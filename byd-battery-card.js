/*
 * BYD Battery-Box HVS Card für Home Assistant
 * --------------------------------------------
 * Zeigt Ladestand, Mindestladestand (Minimum Reserve), Lade-/Entladeleistung
 * und erlaubt Netzladung sowie schnelles Vollladen über Fronius Gen24 (Modbus).
 *
 * Lesen:   Fronius-Integration (Solar API)          -> sensor.*state_of_charge
 * Steuern: fronius_modbus (HACS) oder eigene Modbus- -> number.*minimum_reserve
 *          Entitäten / Skripte                         select.*storage_control_mode
 *                                                      number.*grid_charge_power
 * Keine externen Abhängigkeiten (Vanilla Web Component).
 */

const CARD_VERSION = "1.0.0";

const MODEL_MODULES = { "5.1": 2, "7.7": 3, "10.2": 4, "12.8": 5 };

const DEFAULTS = {
  name: "BYD Battery-Box HVS",
  model: "10.2",
  modules: null,                 // überschreibt die Anzahl aus "model"
  capacity_kwh: null,            // für Anzeige "Energie verfügbar"
  invert_power: false,           // Fronius: + = Entladen, - = Laden
  auto_option: "Auto",
  grid_charge_option: "Charge from Grid",
  grid_charge_power: 3000,       // W für normale Netzladung
  fast_charge_power: 10000,      // W für Schnellvollladung (Hardware begrenzt)
  min_soc_min: 5,
  min_soc_max: 80,
  min_soc_step: 1,
  image: null,                   // z. B. /local/byd-hvs.webp (Produktfoto)
  image_geometry: null,          // Eckpunkte der Modul-Front im Foto (Pixel)
};

// Geometrie des Standard-Produktfotos (1333 x 2000 px, 4 Module, 3/4-Ansicht).
// Die Front der Module ist durch die Perspektive ein Trapez:
// links oben/unten (xl, topL/botL), rechts oben/unten (xr, topR/botR).
const PHOTO_GEOMETRY = {
  width: 1333,
  height: 2000,
  viewBox: "270 280 790 1700",
  xl: 303, xr: 873,
  topL: 558, botL: 1613,
  topR: 526, botR: 1708,
  led: { x: 330, y: 412, r: 13 },
};

class BydBatteryCard extends HTMLElement {
  static getStubConfig() {
    return {
      soc_entity: "sensor.byd_battery_box_premium_hv_state_of_charge",
      min_soc_entity: "number.fronius_minimum_reserve",
      mode_entity: "select.fronius_storage_control_mode",
      grid_charge_power_entity: "number.fronius_grid_charge_power",
      power_entity: "sensor.solarnet_power_battery",
      fast_charge_entity: "input_boolean.byd_schnellladung",
      model: "10.2",
    };
  }

  setConfig(config) {
    if (!config || !config.soc_entity) {
      throw new Error("Bitte 'soc_entity' (Ladestand-Sensor) angeben.");
    }
    this._config = { ...DEFAULTS, ...config };
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  getCardSize() {
    return 6;
  }

  /* ------------------------------------------------------------ helpers */

  _st(id) {
    return id && this._hass ? this._hass.states[id] : undefined;
  }

  _num(id) {
    const s = this._st(id);
    if (!s) return null;
    const v = parseFloat(s.state);
    return Number.isFinite(v) ? v : null;
  }

  _call(domain, service, data) {
    return this._hass.callService(domain, service, data);
  }

  _toast(msg) {
    this.dispatchEvent(
      new CustomEvent("hass-notification", {
        detail: { message: msg },
        bubbles: true,
        composed: true,
      })
    );
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        detail: { entityId },
        bubbles: true,
        composed: true,
      })
    );
  }

  _moduleCount() {
    const c = this._config;
    return c.modules || MODEL_MODULES[String(c.model)] || 4;
  }

  _capacity() {
    const c = this._config;
    if (c.capacity_kwh) return c.capacity_kwh;
    return this._moduleCount() * 2.56;
  }

  _mode() {
    const s = this._st(this._config.mode_entity);
    return s ? s.state : null;
  }

  _fastActive() {
    const s = this._st(this._config.fast_charge_entity);
    return s ? s.state === "on" : this._fastLocal === true;
  }

  _gridActive() {
    return this._mode() === this._config.grid_charge_option;
  }

  /* ------------------------------------------------------------ actions */

  async _setMinSoc(value) {
    const c = this._config;
    const id = c.min_soc_entity;
    if (!id) return this._toast("Kein 'min_soc_entity' konfiguriert.");
    const domain = id.split(".")[0];
    try {
      if (domain === "number" || domain === "input_number") {
        await this._call(domain, "set_value", { entity_id: id, value });
      } else if (c.min_soc_script) {
        await this._call("script", "turn_on", {
          entity_id: c.min_soc_script,
          variables: { value },
        });
      } else {
        this._toast(`'${id}' ist nicht einstellbar (nur number/input_number).`);
      }
    } catch (e) {
      this._toast(`Fehler beim Setzen des Mindestladestands: ${e.message || e}`);
    }
  }

  async _setMode(option) {
    const id = this._config.mode_entity;
    if (!id) throw new Error("Kein 'mode_entity' konfiguriert.");
    const domain = id.split(".")[0];
    await this._call(domain, "select_option", { entity_id: id, option });
  }

  async _setGridPower(watts) {
    const id = this._config.grid_charge_power_entity;
    if (!id) return;
    const domain = id.split(".")[0];
    const s = this._st(id);
    const max = s && s.attributes && s.attributes.max;
    const value = max != null ? Math.min(watts, Number(max)) : watts;
    await this._call(domain, "set_value", { entity_id: id, value });
  }

  async _setFastFlag(on) {
    const id = this._config.fast_charge_entity;
    this._fastLocal = on;
    if (!id) return;
    const domain = id.split(".")[0];
    await this._call(domain, on ? "turn_on" : "turn_off", { entity_id: id });
  }

  // Generische Action (optional): { service: "script.xyz", data: {...} }
  async _runCustom(action) {
    const [domain, service] = action.service.split(".");
    await this._call(domain, service, action.data || action.service_data || {});
  }

  async _toggleGridCharge() {
    const c = this._config;
    try {
      if (c.grid_charge_action && !this._gridActive()) {
        return await this._runCustom(c.grid_charge_action);
      }
      if (c.stop_action && this._gridActive()) {
        await this._setFastFlag(false);
        return await this._runCustom(c.stop_action);
      }
      if (this._gridActive()) {
        await this._setFastFlag(false);
        await this._setMode(c.auto_option);
        this._toast("Netzladung beendet – Modus: Auto");
      } else {
        // Reihenfolge laut fronius_modbus: erst Modus, dann Leistung
        await this._setMode(c.grid_charge_option);
        await this._setGridPower(c.grid_charge_power);
        this._toast(`Netzladung gestartet (${c.grid_charge_power} W)`);
      }
    } catch (e) {
      this._toast(`Netzladung fehlgeschlagen: ${e.message || e}`);
    }
  }

  async _toggleFastCharge() {
    const c = this._config;
    try {
      if (this._fastActive()) {
        await this._setFastFlag(false);
        if (c.stop_action) await this._runCustom(c.stop_action);
        else await this._setMode(c.auto_option);
        this._toast("Schnellladung beendet – Modus: Auto");
        return;
      }
      if (c.fast_charge_action) {
        await this._runCustom(c.fast_charge_action);
      } else {
        await this._setMode(c.grid_charge_option);
        await this._setGridPower(c.fast_charge_power);
      }
      await this._setFastFlag(true);
      this._toast("Schnellladung auf 100 % gestartet");
    } catch (e) {
      this._toast(`Schnellladung fehlgeschlagen: ${e.message || e}`);
    }
  }

  /* ------------------------------------------------------------ render */

  _build() {
    const c = this._config;
    const n = this._moduleCount();
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });

    // --- SVG-Geometrie der HVS: Sockel + n Module + BCU (oben)
    const W = 150, modH = 46, bcuH = 52, baseH = 14, gap = 3, x = 15;
    const top = 10;
    const stackTop = top + bcuH + gap;
    const stackH = n * modH + (n - 1) * gap;
    const totalH = stackTop + stackH + gap + baseH + 8;

    let modules = "";
    for (let i = 0; i < n; i++) {
      const y = stackTop + i * (modH + gap);
      modules += `
        <g class="module">
          <rect x="${x}" y="${y}" width="${W - 2 * x}" height="${modH}" rx="5" class="mod-body"/>
          <rect x="${x + 6}" y="${y + 6}" width="${W - 2 * x - 12}" height="${modH - 12}" rx="3" class="mod-inner"/>
          <line x1="${x + 10}" y1="${y + modH - 5}" x2="${W - x - 10}" y2="${y + modH - 5}" class="mod-groove"/>
        </g>`;
    }

    const svg = c.image ? this._photoSvg() : `
      <svg viewBox="0 0 ${W} ${totalH}" class="hvs" role="img" aria-label="BYD Battery-Box HVS">
        <defs>
          <linearGradient id="bodyGrad" x1="0" x2="1">
            <stop offset="0" stop-color="#2b2f33"/>
            <stop offset="0.5" stop-color="#3d4247"/>
            <stop offset="1" stop-color="#24272a"/>
          </linearGradient>
          <linearGradient id="bcuGrad" x1="0" x2="1">
            <stop offset="0" stop-color="#e9ecef"/>
            <stop offset="0.5" stop-color="#ffffff"/>
            <stop offset="1" stop-color="#d7dbdf"/>
          </linearGradient>
          <linearGradient id="fillGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" class="fill-a"/>
            <stop offset="1" class="fill-b"/>
          </linearGradient>
          <clipPath id="stackClip">
            ${Array.from({ length: n }, (_, i) => {
              const y = stackTop + i * (modH + gap);
              return `<rect x="${x + 6}" y="${y + 6}" width="${W - 2 * x - 12}" height="${modH - 12}" rx="3"/>`;
            }).join("")}
          </clipPath>
        </defs>

        <!-- Schatten -->
        <ellipse cx="${W / 2}" cy="${totalH - 4}" rx="${W / 2 - 10}" ry="4" class="shadow"/>

        <!-- BCU (Battery Control Unit) -->
        <rect x="${x}" y="${top}" width="${W - 2 * x}" height="${bcuH}" rx="6" fill="url(#bcuGrad)" class="bcu"/>
        <rect x="${x + 10}" y="${top + 10}" width="${W - 2 * x - 20}" height="14" rx="3" class="bcu-label"/>
        <text x="${W / 2}" y="${top + 21}" text-anchor="middle" class="bcu-text">B-BOX HVS</text>
        <rect x="${x + 22}" y="${top + 34}" width="${W - 2 * x - 44}" height="5" rx="2.5" class="led"/>
        <circle cx="${W - x - 12}" cy="${top + 36.5}" r="3" class="power-btn"/>

        <!-- Module -->
        ${modules}

        <!-- Füllstand -->
        <g clip-path="url(#stackClip)">
          <rect class="fill" x="${x}" y="${stackTop + stackH}" width="${W - 2 * x}" height="0" fill="url(#fillGrad)"/>
          <rect class="flow" x="${x}" y="${stackTop}" width="${W - 2 * x}" height="${stackH}"/>
        </g>

        <!-- Mindestladestand-Markierung -->
        <g class="min-marker">
          <line x1="${x - 6}" x2="${W - x + 6}" y1="0" y2="0"/>
          <polygon points="${x - 10},-4 ${x - 4},0 ${x - 10},4"/>
        </g>

        <!-- Sockel -->
        <rect x="${x - 4}" y="${stackTop + stackH + gap}" width="${W - 2 * x + 8}" height="${baseH}" rx="3" class="base"/>
      </svg>`;

    root.innerHTML = `
      <style>${BydBatteryCard.styles}</style>
      <ha-card>
        <div class="header">
          <div class="title">${c.name}</div>
          <div class="chip status"></div>
        </div>
        <div class="content">
          <div class="graphic">${svg}</div>
          <div class="info">
            <div class="soc-row" data-more="${c.soc_entity}">
              <span class="soc-value">–</span><span class="soc-unit">%</span>
            </div>
            <div class="label">Ladestand</div>

            <div class="kv">
              <span>Leistung</span><b class="power">–</b>
            </div>
            <div class="kv">
              <span>Energie</span><b class="energy">–</b>
            </div>
            <div class="kv">
              <span>Mindestladestand</span><b class="minsoc">–</b>
            </div>
            <div class="kv mode-kv">
              <span>Modus</span><b class="mode">–</b>
            </div>
          </div>
        </div>

        <div class="slider-block">
          <div class="slider-head">
            <span>Mindestladestand einstellen</span>
            <b class="slider-val">–</b>
          </div>
          <input type="range" class="slider"
                 min="${c.min_soc_min}" max="${c.min_soc_max}" step="${c.min_soc_step}">
        </div>

        <div class="buttons">
          <button class="btn grid">
            <ha-icon icon="mdi:transmission-tower-import"></ha-icon>
            <span>Netzladung</span>
          </button>
          <button class="btn fast">
            <ha-icon icon="mdi:battery-charging-high"></ha-icon>
            <span>Schnell voll laden</span>
          </button>
        </div>
      </ha-card>`;

    // Geometrie für Updates merken
    this._geo = { stackTop, stackH, x, W };
    if (!c.image) this._pgeo = null;
    this._el = (sel) => root.querySelector(sel);

    // Events
    const slider = this._el(".slider");
    slider.addEventListener("input", () => {
      this._dragging = true;
      this._el(".slider-val").textContent = `${slider.value} %`;
      this._drawMinMarker(Number(slider.value));
    });
    slider.addEventListener("change", async () => {
      await this._setMinSoc(Number(slider.value));
      setTimeout(() => (this._dragging = false), 1500);
    });
    this._el(".btn.grid").addEventListener("click", () => this._toggleGridCharge());
    this._el(".btn.fast").addEventListener("click", () => this._toggleFastCharge());
    root.querySelectorAll("[data-more]").forEach((el) =>
      el.addEventListener("click", () => this._moreInfo(el.dataset.more))
    );
    this._el(".minsoc").addEventListener("click", () => this._moreInfo(c.min_soc_entity));
    this._el(".mode").addEventListener("click", () => this._moreInfo(c.mode_entity));

    this._built = true;
  }

  _photoSvg() {
    const c = this._config;
    const g = (this._pgeo = { ...PHOTO_GEOMETRY, ...(c.image_geometry || {}) });
    const esc = String(c.image).replace(/"/g, "&quot;");
    return `
      <svg viewBox="${g.viewBox}" class="hvs photo" role="img" aria-label="BYD Battery-Box HVS">
        <image href="${esc}" x="0" y="0" width="${g.width}" height="${g.height}"/>
        <polygon class="photo-fill" points=""/>
        <circle class="photo-led" cx="${g.led.x}" cy="${g.led.y}" r="${g.led.r}"/>
        <g class="photo-min">
          <line x1="0" y1="0" x2="0" y2="0"/>
          <polygon points=""/>
        </g>
      </svg>`;
  }

  // Höhe (y links / rechts) eines Füllstands p (0..1) im Foto
  _photoLevel(p) {
    const g = this._pgeo;
    return [g.botL - p * (g.botL - g.topL), g.botR - p * (g.botR - g.topR)];
  }

  _drawLevel(soc) {
    const p = soc != null ? Math.max(0, Math.min(100, soc)) / 100 : 0;
    if (this._pgeo) {
      const g = this._pgeo;
      const [yl, yr] = this._photoLevel(p);
      this._el(".photo-fill").setAttribute(
        "points",
        `${g.xl},${yl} ${g.xr},${yr} ${g.xr},${g.botR} ${g.xl},${g.botL}`
      );
      return;
    }
    const { stackTop, stackH } = this._geo;
    const h = stackH * p;
    const fill = this._el(".fill");
    fill.setAttribute("y", stackTop + stackH - h);
    fill.setAttribute("height", h);
  }

  _drawMinMarker(minSoc) {
    const m = this._el(this._pgeo ? ".photo-min" : ".min-marker");
    if (minSoc == null) {
      m.style.display = "none";
      return;
    }
    m.style.display = "";
    if (this._pgeo) {
      const g = this._pgeo;
      const [yl, yr] = this._photoLevel(minSoc / 100);
      const ext = 40; // Linie links etwas überstehen lassen
      const slope = (yr - yl) / (g.xr - g.xl);
      const l = m.querySelector("line");
      l.setAttribute("x1", g.xl - ext);
      l.setAttribute("y1", yl - slope * ext);
      l.setAttribute("x2", g.xr);
      l.setAttribute("y2", yr);
      const tx = g.xl - ext, ty = yl - slope * ext;
      m.querySelector("polygon").setAttribute(
        "points",
        `${tx - 28},${ty - 18} ${tx},${ty} ${tx - 28},${ty + 18}`
      );
      return;
    }
    const { stackTop, stackH } = this._geo;
    const y = stackTop + stackH * (1 - minSoc / 100);
    m.setAttribute("transform", `translate(0, ${y})`);
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    const c = this._config;
    const $ = this._el;

    const soc = this._num(c.soc_entity);
    const minSoc = this._num(c.min_soc_entity);
    let power = this._num(c.power_entity);
    if (power != null && c.invert_power) power = -power;
    // Konvention intern: >0 = Laden, <0 = Entladen
    // Fronius power_battery: >0 = Entladen -> umdrehen
    const charging = power != null ? -power : null;

    const mode = this._mode();
    const grid = this._gridActive();
    const fast = this._fastActive();

    // Ladestand
    $(".soc-value").textContent = soc != null ? Math.round(soc) : "–";
    this._drawLevel(soc);

    // Farbe nach Zustand
    const card = $("ha-card");
    let level = "ok";
    if (soc != null && minSoc != null && soc <= minSoc) level = "crit";
    else if (soc != null && soc < 25) level = "low";
    card.dataset.level = level;

    let state = "idle";
    if (charging != null && charging > 30) state = "charging";
    else if (charging != null && charging < -30) state = "discharging";
    card.dataset.state = state;
    card.dataset.grid = grid ? "on" : "off";
    card.dataset.fast = fast ? "on" : "off";

    // Status-Chip
    const chip = $(".status");
    chip.textContent = fast
      ? "\u26A1 Schnellladung"
      : grid
      ? "Netzladung"
      : state === "charging"
      ? "Lädt"
      : state === "discharging"
      ? "Entlädt"
      : "Bereit";

    // Leistung / Energie
    $(".power").textContent =
      charging == null
        ? "–"
        : `${charging > 0 ? "+" : ""}${
            Math.abs(charging) >= 1000
              ? (charging / 1000).toFixed(2) + " kW"
              : Math.round(charging) + " W"
          }`;
    const cap = this._capacity();
    $(".energy").textContent =
      soc != null ? `${((cap * soc) / 100).toFixed(1)} / ${cap.toFixed(1)} kWh` : "–";

    // Mindestladestand
    $(".minsoc").textContent = minSoc != null ? `${Math.round(minSoc)} %` : "–";
    $(".mode").textContent = mode || "–";
    $(".mode-kv").style.display = c.mode_entity ? "" : "none";

    const slider = $(".slider");
    const minState = this._st(c.min_soc_entity);
    if (minState && minState.attributes) {
      const a = minState.attributes;
      if (a.min != null) slider.min = Math.max(a.min, c.min_soc_min);
      if (a.max != null) slider.max = Math.min(a.max, c.min_soc_max);
      if (a.step != null) slider.step = a.step;
    }
    slider.disabled = !minState;
    if (!this._dragging) {
      if (minSoc != null) slider.value = minSoc;
      $(".slider-val").textContent = minSoc != null ? `${Math.round(minSoc)} %` : "–";
      this._drawMinMarker(minSoc);
    }

    // Buttons
    const canControl = !!(c.mode_entity || c.grid_charge_action);
    const gridBtn = $(".btn.grid");
    gridBtn.classList.toggle("active", grid && !fast);
    gridBtn.querySelector("span").textContent = grid && !fast ? "Netzladung stoppen" : "Netzladung";
    gridBtn.disabled = !canControl || fast;

    const fastBtn = $(".btn.fast");
    fastBtn.classList.toggle("active", fast);
    fastBtn.querySelector("span").textContent = fast ? "Schnellladung stoppen" : "Schnell voll laden";
    fastBtn.disabled = !(c.mode_entity || c.fast_charge_action) || (soc != null && soc >= 100 && !fast);
  }
}

BydBatteryCard.styles = `
  :host { --byd-accent: var(--success-color, #43a047); }
  ha-card { display:block; padding: 16px; overflow: hidden;
            background: var(--ha-card-background, var(--card-background-color, #fff));
            border-radius: var(--ha-card-border-radius, 12px); }
  ha-card[data-level="low"]  { --byd-accent: var(--warning-color, #ffa000); }
  ha-card[data-level="crit"] { --byd-accent: var(--error-color, #db4437); }

  .header { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; }
  .title { font-size: 1.2em; font-weight: 500; color: var(--primary-text-color); }
  .chip { font-size:.8em; padding:3px 10px; border-radius:12px;
          background: color-mix(in srgb, var(--byd-accent) 18%, transparent);
          color: var(--byd-accent); font-weight:600; white-space:nowrap; }
  ha-card[data-grid="on"] .chip, ha-card[data-fast="on"] .chip {
          --byd-accent: var(--info-color, #039be5); }

  .content { display:flex; gap:16px; align-items:center; }
  .graphic { flex: 0 0 42%; max-width: 170px; }
  .hvs { width:100%; height:auto; display:block; }
  .info { flex:1; min-width:0; }

  .soc-row { cursor:pointer; line-height:1; color: var(--primary-text-color); }
  .soc-value { font-size: 3.2em; font-weight: 300; }
  .soc-unit { font-size: 1.4em; margin-left:2px; color: var(--secondary-text-color); }
  .label { color: var(--secondary-text-color); font-size:.85em; margin: 2px 0 12px; }
  .kv { display:flex; justify-content:space-between; gap:8px; padding:5px 0;
        border-top:1px solid var(--divider-color, rgba(127,127,127,.2)); font-size:.92em; }
  .kv span { color: var(--secondary-text-color); }
  .kv b { font-weight:500; color: var(--primary-text-color); cursor:pointer; text-align:right; }

  /* SVG */
  .mod-body { fill: url(#bodyGrad); stroke:#15171a; stroke-width:1; }
  .mod-inner { fill:#1b1e21; }
  .mod-groove { stroke:#4a5056; stroke-width:1; }
  .bcu { stroke:#b9bec4; stroke-width:1; }
  .bcu-label { fill:#c8102e; }
  .bcu-text { fill:#fff; font: 700 9px sans-serif; letter-spacing:1px; }
  .led { fill: var(--byd-accent); filter: drop-shadow(0 0 3px var(--byd-accent)); }
  .power-btn { fill:#9aa0a6; }
  .base { fill:#1a1c1f; stroke:#3a3f45; stroke-width:1; }
  .shadow { fill: rgba(0,0,0,.25); }
  .fill-a { stop-color: var(--byd-accent); stop-opacity:.95; }
  .fill-b { stop-color: var(--byd-accent); stop-opacity:.55; }
  .fill { transition: y .8s ease, height .8s ease; }
  .flow { fill: transparent; }
  ha-card[data-state="charging"] .flow {
    fill: url(#fillGrad); opacity:0; animation: pulse 2s ease-in-out infinite; }
  ha-card[data-state="charging"] .led { animation: blink 1.4s ease-in-out infinite; }
  .min-marker line { stroke: var(--error-color, #db4437); stroke-width:2; stroke-dasharray:4 3; }
  .min-marker polygon { fill: var(--error-color, #db4437); }
  /* Produktfoto-Modus */
  .hvs.photo { overflow: visible; }
  .photo-fill { fill: var(--byd-accent); opacity: .55; mix-blend-mode: multiply;
                transition: all .8s ease; }
  .photo-led { fill: var(--byd-accent); opacity: .9;
               filter: drop-shadow(0 0 10px var(--byd-accent)); }
  ha-card[data-state="charging"] .photo-led { animation: blink 1.6s ease-in-out infinite; }
  ha-card[data-state="charging"] .photo-fill { animation: breathe 2.4s ease-in-out infinite; }
  .photo-min line { stroke: var(--error-color, #db4437); stroke-width: 10;
                    stroke-dasharray: 26 16; }
  .photo-min polygon { fill: var(--error-color, #db4437); }
  @keyframes breathe { 0%,100% { opacity:.55 } 50% { opacity:.35 } }
  @keyframes pulse { 0%,100% { opacity:0 } 50% { opacity:.12 } }
  @keyframes blink { 0%,100% { opacity:1 } 50% { opacity:.35 } }

  /* Slider */
  .slider-block { margin-top:14px; }
  .slider-head { display:flex; justify-content:space-between; font-size:.9em;
                 color: var(--secondary-text-color); margin-bottom:4px; }
  .slider-head b { color: var(--primary-text-color); }
  .slider { width:100%; accent-color: var(--error-color, #db4437); cursor:pointer; }
  .slider:disabled { opacity:.4; cursor:not-allowed; }

  /* Buttons */
  .buttons { display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-top:14px; }
  .btn { display:flex; align-items:center; justify-content:center; gap:6px;
         padding:10px 8px; border-radius:10px; cursor:pointer; font: inherit; font-size:.9em;
         border:1px solid var(--divider-color, rgba(127,127,127,.3));
         background: var(--secondary-background-color, rgba(127,127,127,.08));
         color: var(--primary-text-color); transition: background .2s, color .2s; }
  .btn:hover:not(:disabled) { filter: brightness(1.08); }
  .btn:disabled { opacity:.45; cursor:not-allowed; }
  .btn.active { background: var(--info-color, #039be5); color:#fff; border-color:transparent; }
  .btn.fast.active { background: var(--warning-color, #ffa000); }
  .btn ha-icon { --mdc-icon-size: 20px; }
`;

customElements.define("byd-battery-card", BydBatteryCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "byd-battery-card",
  name: "BYD Battery-Box HVS Card",
  description: "Ladestand, Mindestladestand und Netzladung für BYD HVS am Fronius Gen24",
  preview: true,
});

console.info(
  `%c BYD-BATTERY-CARD %c v${CARD_VERSION} `,
  "color:#fff;background:#c8102e;font-weight:700",
  "color:#c8102e;background:#fff"
);
