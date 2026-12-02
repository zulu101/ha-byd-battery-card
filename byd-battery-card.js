/**
 * BYD Battery Card for Home Assistant
 *
 * Lovelace card for a BYD Battery-Box Premium HVS/HVM connected to a
 * Fronius GEN24 inverter. Readings come from the battery device of the
 * Fronius integration, controls (minimum reserve, grid charging, forced
 * charging) from the inverter's Modbus storage control entities.
 *
 * No build step, no external dependencies.
 */

const CARD_VERSION = "1.0.0";
const MODULE_WH = 2560; // one HVS module (HVM: 2760 Wh – set `modules` manually)
const FORCE_KEY = "byd-battery-card:force:";
const AVG_REFRESH = 5 * 60 * 1000; // how often the average consumption is fetched

const ROLE_LIST = {
  battery: ["soc", "power", "voltage", "current", "temperature", "capacity", "capacity_design", "min_soc_sensor"],
  house: ["consumption"],
  inverter: ["min_soc", "grid_charge", "discharge_limit", "discharge_limit_switch", "charge_limit", "charge_limit_switch"],
};

const COLORS = {
  ok: "#43a047",
  low: "#fb8c00",
  critical: "#e53935",
  charge: "#1e88e5",
  force: "#8e24aa",
};

// Material Design Icons (Apache 2.0) – inlined so the card has no icon dependency
const ICONS = {
  bolt: "M7,2V13H10V22L17,10H13L17,2H7Z",
  tower:
    "M8.28,5.45L6.5,4.55L7.76,2H16.23L17.5,4.55L15.72,5.44L15,4H9L8.28,5.45M18.62,8H14.09L13.3,5H10.7L9.91,8H5.38L4.1,10.55L5.89,11.44L6.62,10H17.38L18.1,11.45L19.89,10.56L18.62,8M17.77,22H15.7L15.46,21.1L12,15.9L8.53,21.1L8.3,22H6.23L9.12,11H11.19L10.83,12.35L12,14.1L13.16,12.35L12.81,11H14.88L17.77,22M11.4,15L10.5,13.65L9.32,18.13L11.4,15M14.68,18.12L13.5,13.64L12.6,15L14.68,18.12Z",
  shield: "M12,1L3,5V11C3,16.55 6.84,21.74 12,23C17.16,21.74 21,16.55 21,11V5L12,1Z",
  up: "M13,20H11V8L5.5,13.5L4.08,12.08L12,4.16L19.92,12.08L18.5,13.5L13,8V20Z",
  down: "M11,4H13V16L18.5,10.5L19.92,11.92L12,19.84L4.08,11.92L5.5,10.5L11,16V4Z",
  pause: "M14,19H18V5H14M6,19H10V5H6V19Z",
  stop: "M18,18H6V6H18V18Z",
  minus: "M19,13H5V11H19V13Z",
  plus: "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",
};

const I18N = {
  de: {
    name: "BYD Battery-Box",
    charging: "Lädt",
    discharging: "Entlädt",
    idle: "Ruhezustand",
    forcing: "Zwangsladung aus dem Netz",
    unavailable: "Nicht verfügbar",
    full_in: "voll in {d}",
    target_in: "{p} % in {d}",
    reserve_in: "Reserve in {d}",
    energy: "Energie",
    usable: "Nutzbar bis Reserve",
    runtime: "≈ {d}",
    runtime_discharge: "bei {w} Entladung",
    runtime_avg: "bei Ø {w} ({m} Min.)",
    runtime_current: "bei {w} Verbrauch",
    runtime_none: "Reserve erreicht",
    voltage: "Spannung",
    temperature: "Temperatur",
    capacity: "Kapazität",
    reserve: "Reserve",
    controls: "Steuerung",
    min_soc: "Mindestladestand",
    min_soc_desc: "Bis hierhin wird der Akku höchstens entladen",
    grid_charge: "Laden aus dem Netz",
    grid_charge_desc: "Wechselrichter darf den Akku aus dem Netz laden",
    force_start: "Jetzt aus dem Netz vollladen",
    force_start_target: "Jetzt aus dem Netz auf {p} % laden",
    force_target: "Laden bis",
    force_confirm: "Zum Bestätigen erneut tippen",
    force_stop: "Zwangsladung stoppen",
    force_active: "Lädt mit {p} % Leistung aus dem Netz",
    force_auto_stop: "Endet automatisch bei {p} %",
    force_manual_stop: "Läuft, bis du sie stoppst",
    force_missing: "Für die Zwangsladung fehlen die Entitäten für die Entladebegrenzung des Wechselrichters.",
    force_grid_hint: "Schaltet „Laden aus dem Netz“ dafür kurz ein.",
    no_battery: "Keine BYD-Batterie gefunden. Bitte in der Kartenkonfiguration das Batterie-Gerät wählen.",
    h: "Std.",
    min: "Min.",
    days: "Tage",
    editor: {
      battery_device: "Batterie (BYD Battery-Box)",
      inverter_device: "Wechselrichter (Fronius, Modbus)",
      title: "Titel (optional)",
      name: "Name in der Karte (optional)",
      show_details: "Messwerte anzeigen",
      show_controls: "Steuerung anzeigen",
      show_force_charge: "Schnellladen anzeigen",
      force_charge_power: "Schnellladen: Leistung",
      force_charge_target: "Schnellladen: vorausgewähltes Ziel",
      auto_stop: "Schnellladen bei Ziel automatisch beenden",
      modules: "Anzahl Module (0 = automatisch)",
      entities: "Entitäten einzeln festlegen",
      soc: "Ladezustand",
      power: "Batterieleistung (W, + = Laden)",
      consumption: "Hausverbrauch (für die Restlaufzeit)",
      runtime_basis: "Restlaufzeit im Ruhezustand berechnen mit",
      average_minutes: "Mittelungsfenster für den Verbrauch",
      voltage: "Spannung",
      current: "Stromstärke (+ = Laden)",
      temperature: "Temperatur",
      capacity: "Kapazität",
      capacity_design: "Ausgelegte Kapazität",
      min_soc_sensor: "Mindestladestand (Sensor)",
      min_soc: "Mindestreserve (Number)",
      grid_charge: "Batterieladung aus dem Netz (Switch)",
      discharge_limit: "Grenzwert Entladeleistung (Number)",
      discharge_limit_switch: "Begrenzung Entladeleistung (Switch)",
      charge_limit: "Grenzwert Ladeleistung (Number)",
      charge_limit_switch: "Begrenzung Ladeleistung (Switch)",
    },
  },
  en: {
    name: "BYD Battery-Box",
    charging: "Charging",
    discharging: "Discharging",
    idle: "Idle",
    forcing: "Forced charging from grid",
    unavailable: "Unavailable",
    full_in: "full in {d}",
    target_in: "{p} % in {d}",
    reserve_in: "reserve in {d}",
    energy: "Energy",
    usable: "Usable to reserve",
    runtime: "≈ {d}",
    runtime_discharge: "at {w} discharge",
    runtime_avg: "at Ø {w} ({m} min)",
    runtime_current: "at {w} load",
    runtime_none: "Reserve reached",
    voltage: "Voltage",
    temperature: "Temperature",
    capacity: "Capacity",
    reserve: "Reserve",
    controls: "Controls",
    min_soc: "Minimum state of charge",
    min_soc_desc: "The battery is never discharged below this level",
    grid_charge: "Charge from grid",
    grid_charge_desc: "Inverter may charge the battery from the grid",
    force_start: "Fully charge from grid now",
    force_start_target: "Charge from grid to {p} % now",
    force_target: "Charge to",
    force_confirm: "Tap again to confirm",
    force_stop: "Stop forced charging",
    force_active: "Charging from grid at {p} % power",
    force_auto_stop: "Stops automatically at {p} %",
    force_manual_stop: "Runs until you stop it",
    force_missing: "Forced charging needs the inverter's discharge limit entities.",
    force_grid_hint: "Temporarily enables “Charge from grid”.",
    no_battery: "No BYD battery found. Please select the battery device in the card configuration.",
    h: "h",
    min: "min",
    days: "days",
    editor: {
      battery_device: "Battery (BYD Battery-Box)",
      inverter_device: "Inverter (Fronius, Modbus)",
      title: "Title (optional)",
      name: "Name inside the card (optional)",
      show_details: "Show readings",
      show_controls: "Show controls",
      show_force_charge: "Show fast charging",
      force_charge_power: "Fast charging: power",
      force_charge_target: "Fast charging: preselected target",
      auto_stop: "Stop fast charging automatically at target",
      modules: "Number of modules (0 = automatic)",
      entities: "Override entities",
      soc: "State of charge",
      power: "Battery power (W, + = charging)",
      consumption: "House consumption (for the runtime)",
      runtime_basis: "Runtime while idle is based on",
      average_minutes: "Averaging window for consumption",
      voltage: "Voltage",
      current: "Current (+ = charging)",
      temperature: "Temperature",
      capacity: "Capacity",
      capacity_design: "Designed capacity",
      min_soc_sensor: "Minimum state of charge (sensor)",
      min_soc: "Minimum reserve (number)",
      grid_charge: "Battery charging from grid (switch)",
      discharge_limit: "Discharge power limit (number)",
      discharge_limit_switch: "Discharge power limitation (switch)",
      charge_limit: "Charge power limit (number)",
      charge_limit_switch: "Charge power limitation (switch)",
    },
  },
};

const DEFAULTS = {
  show_details: true,
  show_controls: true,
  show_force_charge: true,
  force_charge_power: 100,
  force_charge_target: 100,
  force_charge_targets: [80, 90, 100],
  auto_stop: true,
  modules: 0,
  runtime_basis: "average", // average | current
  average_minutes: 30,
};

/* ---------------------------------------------------------------- helpers */

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const svgIcon = (path, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;

const num = (st) => {
  if (!st || st.state === "unavailable" || st.state === "unknown") return null;
  const v = Number(st.state);
  return Number.isFinite(v) ? v : null;
};

const isOn = (st) => st?.state === "on";
const usable = (st) => st && st.state !== "unavailable" && st.state !== "unknown";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function fireEvent(node, type, detail) {
  node.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
}

/** Wh value of an energy sensor, whatever its unit */
function toWh(st) {
  const v = num(st);
  if (v == null) return null;
  const u = st.attributes.unit_of_measurement;
  return u === "kWh" ? v * 1000 : u === "MWh" ? v * 1e6 : v;
}

/** Guess an entity's role from its domain, device class, unit and id/name */
function batteryRole(st) {
  const id = st.entity_id;
  if (!id.startsWith("sensor.")) return null;
  const a = st.attributes;
  const text = `${id} ${a.friendly_name || ""}`.toLowerCase();
  if (/minrsv|min_rsv|mindest|minimum/.test(text)) return "min_soc_sensor";
  if (a.device_class === "battery" || /state_of_charge|ladezustand/.test(text)) return "soc";
  if (a.device_class === "power") return "power";
  if (a.device_class === "voltage") return "voltage";
  if (a.device_class === "current") return "current";
  if (a.device_class === "temperature") return "temperature";
  if (/^(k|M)?Wh$/.test(a.unit_of_measurement || "")) {
    if (/design|ausgelegt/.test(text)) return "capacity_design";
    return "capacity";
  }
  return null;
}

function inverterRole(st) {
  const id = st.entity_id;
  const domain = id.split(".")[0];
  const text = `${id} ${st.attributes.friendly_name || ""}`.toLowerCase();
  const discharge = /entlade|discharg/.test(text);
  if (domain === "number") {
    if (/reserve/.test(text)) return "min_soc";
    if (discharge) return "discharge_limit";
    if (/batterieladeleistung|ladeleistung|charg/.test(text) && /batter|storage|speicher/.test(text)) return "charge_limit";
  }
  if (domain === "switch") {
    if (discharge) return "discharge_limit_switch";
    if (/netz|grid/.test(text) && /lad|charg/.test(text)) return "grid_charge";
    if (/ladeleistung|charg/.test(text) && /batter|storage|speicher/.test(text)) return "charge_limit_switch";
  }
  return null;
}

/* ------------------------------------------------------------------ card */

class BydBatteryCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._pending = {};
    this._busy = false;
    this._confirm = false;
  }

  static getConfigElement() {
    return document.createElement("byd-battery-card-editor");
  }

  static getStubConfig(hass) {
    const card = new BydBatteryCard();
    card._hass = hass;
    card._config = { ...DEFAULTS };
    const ids = card._findDevices();
    const cfg = {};
    if (ids.battery) cfg.battery_device = ids.battery;
    if (ids.inverter) cfg.inverter_device = ids.inverter;
    return cfg;
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = { ...DEFAULTS, ...config };
    this._refs = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const ents = this._resolveEntities();
    const refs = [hass.locale, hass.language, ...Object.values(ents).map((id) => hass.states[id])];
    const prev = this._refs;
    const changed = !prev || prev.length !== refs.length || refs.some((r, i) => r !== prev[i]);
    if (!changed) return;
    this._refs = refs;
    this._fetchAverage();
    this._checkAutoStop();
    if (this._busy) this._dirty = true;
    else this._render();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    // re-render when pending values time out
    this._timer = setInterval(() => {
      const now = Date.now();
      if (Object.values(this._pending).some((p) => p.until < now) && !this._busy) this._render();
    }, 2000);
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  getCardSize() {
    const c = this._config || DEFAULTS;
    return 4 + (c.show_details ? 1 : 0) + (c.show_controls ? 3 : 0);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  /* -------------------------------------------------------- data access */

  get _t() {
    const lang = (this._hass?.locale?.language || this._hass?.language || "en").slice(0, 2);
    return I18N[lang] || I18N.en;
  }

  get _lang() {
    return this._hass?.locale?.language || this._hass?.language || "en";
  }

  _entitiesOf(deviceId) {
    return Object.values(this._hass.entities || {}).filter((e) => e.device_id === deviceId && !e.hidden);
  }

  /** Find the battery and inverter devices when they are not configured */
  _findDevices() {
    const hass = this._hass;
    const cfg = this._config || {};
    let battery = cfg.battery_device;
    let inverter = cfg.inverter_device;
    const ents = Object.values(hass.entities || {});

    if (!battery) {
      const devices = Object.values(hass.devices || {});
      const byd = devices.find((d) => /byd|battery-box/i.test(`${d.manufacturer} ${d.model} ${d.name}`));
      if (byd) battery = byd.id;
      else {
        const soc = ents.find((e) => e.device_id && hass.states[e.entity_id]?.attributes.device_class === "battery" && e.platform === "fronius");
        battery = soc?.device_id;
      }
    }
    if (!inverter) {
      const reserve = ents.find(
        (e) => e.device_id && e.device_id !== battery && e.entity_id.startsWith("number.") && hass.states[e.entity_id] && inverterRole(hass.states[e.entity_id]) === "min_soc"
      );
      inverter = reserve?.device_id;
    }
    return { battery, inverter };
  }

  _resolveEntities() {
    const hass = this._hass;
    const result = {};
    if (!hass || !this._config) return result;
    const { battery, inverter } = this._findDevices();
    this._devices = { battery, inverter };

    if (battery) {
      for (const e of this._entitiesOf(battery)) {
        const st = hass.states[e.entity_id];
        const role = st && batteryRole(st);
        if (role && !result[role]) result[role] = e.entity_id;
      }
    }
    if (inverter) {
      for (const e of this._entitiesOf(inverter)) {
        const st = hass.states[e.entity_id];
        const role = st && inverterRole(st);
        if (role && !result[role]) result[role] = e.entity_id;
      }
    }
    // house consumption of the Fronius power flow (SolarNet device)
    const load = Object.values(hass.entities || {}).find((e) => {
      const st = hass.states[e.entity_id];
      if (e.platform !== "fronius" || !st || !e.entity_id.startsWith("sensor.") || st.attributes.device_class !== "power") return false;
      const text = `${e.entity_id} ${st.attributes.friendly_name || ""}`.toLowerCase();
      return /verbrauch|load|consumption/.test(text) && !/speicher|storage|netz|grid|batter/.test(text);
    });
    if (load) result.consumption = load.entity_id;
    for (const [role, id] of Object.entries(this._config.entities || {})) if (id) result[role] = id;
    this._entities = result;
    return result;
  }

  _state(role) {
    const id = this._entities?.[role];
    return id ? this._hass.states[id] : undefined;
  }

  /** current value of a controllable entity, preferring a value we just sent */
  _value(role) {
    const st = this._state(role);
    const p = this._pending[role];
    if (p) {
      const actual = st ? (st.entity_id.startsWith("number.") || st.entity_id.startsWith("input_number.") ? num(st) : st.state) : null;
      if (actual === p.value || Date.now() > p.until) delete this._pending[role];
      else return p.value;
    }
    if (!st) return null;
    const domain = st.entity_id.split(".")[0];
    return domain === "number" || domain === "input_number" ? num(st) : st.state;
  }

  _data() {
    const soc = num(this._state("soc"));
    const minSoc = this._value("min_soc") ?? num(this._state("min_soc_sensor"));
    const capWh = toWh(this._state("capacity")) ?? toWh(this._state("capacity_design"));
    let power = num(this._state("power"));
    if (power == null) {
      const v = num(this._state("voltage"));
      const i = num(this._state("current"));
      if (v != null && i != null) power = v * i;
    }
    const dl = this._value("discharge_limit");
    const forcing = this._value("discharge_limit_switch") === "on" && dl != null && dl < 0;
    return { soc, minSoc, capWh, power, forcing, dl };
  }

  get _avgMinutes() {
    return clamp(Math.round(Number(this._config.average_minutes) || 30), 5, 24 * 60);
  }

  /** mean house consumption of the last minutes from the recorder statistics (5-minute resolution) */
  _fetchAverage() {
    const id = this._entities?.consumption;
    if (!id || this._config.runtime_basis === "current" || !this._hass.callWS) return;
    const minutes = this._avgMinutes;
    const key = `${id}|${minutes}`;
    const avg = this._avg;
    if (avg && avg.key === key && (avg.loading || Date.now() - avg.at < AVG_REFRESH)) return;
    this._avg = { key, value: avg?.key === key ? avg.value : null, at: Date.now(), loading: true };
    this._hass
      .callWS({ type: "recorder/statistic_during_period", statistic_id: id, rolling_window: { duration: { minutes } }, types: ["mean"] })
      .then((res) => {
        const v = Number(res?.mean);
        this._avg = { key, value: Number.isFinite(v) ? Math.abs(v) : null, at: Date.now() };
        if (!this._busy) this._render();
      })
      .catch(() => {
        this._avg = { key, value: null, at: Date.now() };
      });
  }

  /** estimated hours until the reserve is reached, and the load it is based on */
  _runtime(d) {
    if (d.soc == null || !d.capWh) return null;
    const energy = Math.max(0, ((d.soc - (d.minSoc ?? 0)) / 100) * d.capWh);
    if (energy <= 0) return { hours: 0 };
    let w = null;
    let basis = null;
    if (d.power != null && d.power < -20) {
      w = -d.power;
      basis = "discharge";
    } else {
      const avg = this._avg?.key === `${this._entities.consumption}|${this._avgMinutes}` ? this._avg.value : null;
      const cur = num(this._state("consumption"));
      if (this._config.runtime_basis !== "current" && avg) {
        w = avg;
        basis = "avg";
      } else if (cur != null && Math.abs(cur) > 20) {
        w = Math.abs(cur);
        basis = "current";
      }
    }
    if (!w) return null;
    return { hours: energy / w, w, basis };
  }

  /* --------------------------------------------------------- formatting */

  _fmt(v, digits = 1) {
    return new Intl.NumberFormat(this._lang, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(v);
  }

  _fmtPower(w) {
    const a = Math.abs(w);
    return a >= 1000 ? `${this._fmt(a / 1000, a >= 10000 ? 1 : 2)} kW` : `${this._fmt(a, 0)} W`;
  }

  _fmtEnergy(wh) {
    return `${this._fmt(wh / 1000, wh >= 10000 ? 1 : 2)} kWh`;
  }

  _fmtDuration(hours) {
    const t = this._t;
    if (hours >= 48) return `${this._fmt(hours / 24, hours >= 240 ? 0 : 1)} ${t.days}`;
    const mins = Math.max(1, Math.round(hours * 60));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m} ${t.min}`;
    if (m === 0 || h >= 10) return `${h} ${t.h}`;
    return `${h} ${t.h} ${m} ${t.min}`;
  }

  /* ----------------------------------------------------------- services */

  _call(role, service, data = {}) {
    const id = this._entities[role];
    if (!id) return Promise.resolve();
    const domain = id.split(".")[0];
    return this._hass.callService(domain, service, { entity_id: id, ...data });
  }

  _setNumber(role, value) {
    this._pending[role] = { value, until: Date.now() + 15000 };
    return this._call(role, "set_value", { value });
  }

  _setSwitch(role, on) {
    this._pending[role] = { value: on ? "on" : "off", until: Date.now() + 15000 };
    return this._call(role, on ? "turn_on" : "turn_off");
  }

  /** targets offered on the card, always including the configured default */
  get _targets() {
    const c = this._config;
    const list = (Array.isArray(c.force_charge_targets) ? c.force_charge_targets : DEFAULTS.force_charge_targets)
      .map((v) => clamp(Math.round(Number(v)), 1, 100))
      .filter(Number.isFinite);
    list.push(this._defaultTarget);
    return [...new Set(list)].sort((a, b) => a - b);
  }

  get _defaultTarget() {
    return clamp(Number(this._config.force_charge_target) || 100, 1, 100);
  }

  /** target picked on the card for the next forced charge */
  get _selTarget() {
    if (this._target != null) return this._target;
    // already above the default: offer the next target that still makes sense
    const soc = num(this._state("soc"));
    if (soc != null && soc >= this._defaultTarget) return this._targets.find((v) => v > soc) ?? this._defaultTarget;
    return this._defaultTarget;
  }

  /** target of the running forced charge (as started in this browser) */
  get _activeTarget() {
    try {
      const saved = JSON.parse(localStorage.getItem(this._forceKey) || "null");
      if (saved?.target) return saved.target;
    } catch (e) {
      /* ignore */
    }
    return this._defaultTarget;
  }

  get _forceKey() {
    return FORCE_KEY + (this._entities.discharge_limit_switch || "");
  }

  async _startForce() {
    const c = this._config;
    const saved = {
      grid: this._value("grid_charge"),
      sw: this._value("discharge_limit_switch"),
      dl: this._value("discharge_limit"),
      target: this._selTarget,
    };
    try {
      localStorage.setItem(this._forceKey, JSON.stringify(saved));
    } catch (e) {
      /* private mode – stopping then just switches the limitation off */
    }
    const power = clamp(Number(c.force_charge_power) || 100, 1, 100);
    this._autoStopped = false;
    this._target = undefined; // next time start from the preselection again
    if (this._entities.grid_charge && saved.grid !== "on") await this._setSwitch("grid_charge", true);
    await this._setNumber("discharge_limit", -power);
    await this._setSwitch("discharge_limit_switch", true);
    this._render();
  }

  async _stopForce() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(this._forceKey) || "null");
      localStorage.removeItem(this._forceKey);
    } catch (e) {
      saved = null;
    }
    // restore what was set before; a positive discharge limit stays active
    if (saved && saved.sw === "on" && saved.dl != null && saved.dl >= 0) {
      await this._setNumber("discharge_limit", saved.dl);
    } else {
      await this._setSwitch("discharge_limit_switch", false);
      if (saved && saved.dl != null) await this._setNumber("discharge_limit", saved.dl);
    }
    if (saved && saved.grid === "off" && this._entities.grid_charge) await this._setSwitch("grid_charge", false);
    this._render();
  }

  _checkAutoStop() {
    const c = this._config;
    if (!c?.auto_stop || !this._entities) return;
    const { soc, forcing } = this._data();
    const target = this._activeTarget;
    if (forcing && soc != null && soc >= target && !this._autoStopped) {
      this._autoStopped = true;
      this._stopForce();
    }
    if (!forcing) this._autoStopped = false;
  }

  /* ------------------------------------------------------------- render */

  _render() {
    if (!this._config || !this._hass) return;
    this._dirty = false;
    const t = this._t;
    const c = this._config;
    this._resolveEntities();
    const socSt = this._state("soc");

    let body;
    if (!socSt) {
      body = `<div class="warning">${esc(t.no_battery)}</div>`;
    } else {
      const d = this._data();
      body = `
        <div class="main">
          <div class="graphic" role="button" tabindex="0" data-entity="${esc(this._entities.soc)}">${this._renderBattery(d)}</div>
          <div class="info">${this._renderInfo(d)}</div>
        </div>
        ${c.show_controls ? this._renderControls(d) : ""}`;
    }

    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <ha-card>
        ${c.title ? `<div class="card-header">${esc(c.title)}</div>` : ""}
        <div class="content">${body}</div>
      </ha-card>`;
    this._bind();
  }

  _socColor(soc, minSoc) {
    if (soc == null) return "#9e9e9e";
    const min = minSoc ?? 10;
    if (soc <= min + 1) return COLORS.critical;
    if (soc < min + 15) return COLORS.low;
    return COLORS.ok;
  }

  _status(d) {
    const t = this._t;
    const socSt = this._state("soc");
    if (!usable(socSt)) return { key: "unavailable", text: t.unavailable, icon: ICONS.pause, color: "#9e9e9e" };
    const p = d.power ?? 0;
    if (d.forcing) return { key: "force", text: t.forcing, icon: ICONS.tower, color: COLORS.force };
    if (p > 20) return { key: "charge", text: t.charging, icon: ICONS.up, color: COLORS.charge };
    if (p < -20) return { key: "discharge", text: t.discharging, icon: ICONS.down, color: COLORS.low };
    return { key: "idle", text: t.idle, icon: ICONS.pause, color: "var(--secondary-text-color)" };
  }

  /** Illustration of a BYD Battery-Box Premium HVS; the modules show the state of charge */
  _renderBattery(d) {
    const cap = d.capWh;
    const n = clamp(Number(this._config.modules) || (cap ? Math.round(cap / MODULE_WH) : 4) || 4, 2, 10);
    const soc = d.soc;
    const status = this._status(d);
    const fill = this._socColor(soc, d.minSoc);

    const x0 = 8, x1 = 104, dx = 26, dy = -12;
    const top = 26, bmuH = 46;
    const mTop = top + bmuH + 3, mBottom = 276, gap = 3;
    const mh = (mBottom - mTop - gap * (n - 1)) / n;
    const box = (y, h, front, side, stroke) =>
      `<path d="M${x1},${y}L${x1 + dx},${y + dy}V${y + h + dy}L${x1},${y + h}Z" fill="${side}" stroke="${stroke}" stroke-width=".6"/>` +
      `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}" fill="${front}" stroke="${stroke}" stroke-width=".6"/>`;

    let s = "";
    // floor shadow
    s += `<ellipse cx="${(x0 + x1 + dx) / 2}" cy="${mBottom + 30}" rx="66" ry="6" fill="#000" opacity=".12"/>`;

    // modules
    let clip = "";
    for (let i = 0; i < n; i++) {
      const y = mTop + i * (mh + gap);
      s += box(y, mh, "var(--byd-module, #f5f6f7)", "var(--byd-module-side, #e2e4e6)", "var(--byd-edge, #c9ccd0)");
      // handle recess on the side
      const hy = y + mh * 0.42;
      s += `<path d="M${x1 + 8},${hy - 1.4}L${x1 + 18},${hy - 5.6}V${hy + 4.4}L${x1 + 8},${hy + 8.6}Z" fill="var(--byd-handle, #c4c7cb)"/>`;
      s += `<path d="M${x1 + 8},${hy - 1.4}L${x1 + 18},${hy - 5.6}" stroke="#9fa3a8" stroke-width=".8"/>`;
      // small LED slot on the front
      s += `<rect x="${x0 + 5}" y="${y + mh - 9}" width="1.4" height="5" rx=".7" fill="#c2c5c9"/>`;
      clip += `<rect x="${x0 + 1.5}" y="${y + 1.5}" width="${x1 - x0 - 3}" height="${mh - 3}" rx="1.5"/>`;
    }

    // state of charge fill inside the module fronts
    const span = mBottom - mTop;
    const lvl = soc == null ? 0 : clamp(soc, 0, 100) / 100;
    const yLvl = mBottom - span * lvl;
    const uid = `byd${Math.random().toString(36).slice(2, 8)}`;
    s += `<defs>
        <clipPath id="${uid}c">${clip}</clipPath>
        <linearGradient id="${uid}g" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="${fill}" stop-opacity=".95"/><stop offset=".55" stop-color="${fill}" stop-opacity=".75"/><stop offset="1" stop-color="${fill}" stop-opacity=".9"/>
        </linearGradient>
        <linearGradient id="${uid}s" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
      </defs>`;
    s += `<g clip-path="url(#${uid}c)">`;
    s += `<rect x="${x0}" y="${yLvl}" width="${x1 - x0}" height="${mBottom - yLvl}" fill="url(#${uid}g)"/>`;
    if ((status.key === "charge" || status.key === "force") && lvl > 0.02) {
      s += `<rect x="${x0}" y="${mBottom}" width="${x1 - x0}" height="26" fill="url(#${uid}s)">
          <animate attributeName="y" from="${mBottom}" to="${yLvl - 26}" dur="2.4s" repeatCount="indefinite"/></rect>`;
    }
    if (lvl > 0) s += `<rect x="${x0}" y="${yLvl}" width="${x1 - x0}" height="1.6" fill="#fff" opacity=".7"/>`;
    s += `</g>`;

    // minimum reserve marker
    if (d.minSoc != null && d.minSoc > 0) {
      const yR = mBottom - span * (clamp(d.minSoc, 0, 100) / 100);
      s += `<line x1="${x0 - 4}" x2="${x1}" y1="${yR}" y2="${yR}" stroke="${COLORS.critical}" stroke-width="1.4" stroke-dasharray="4 3"/>`;
      s += `<path d="M${x0 - 7},${yR - 4}L${x0 - 1},${yR}L${x0 - 7},${yR + 4}Z" fill="${COLORS.critical}"/>`;
    }

    // base with feet
    const by = mBottom + 3;
    s += box(by, 16, "var(--byd-grey, #8b8e92)", "var(--byd-grey-side, #6e7175)", "#5f6266");
    for (const fx of [x0 + 12, x1 - 12]) s += `<rect x="${fx - 5}" y="${by + 16}" width="10" height="5" rx="2" fill="#a9acb0"/>`;
    s += `<rect x="${x1 + dx - 14}" y="${by + 16 + dy}" width="8" height="4" rx="2" fill="#a9acb0"/>`;

    // battery management unit with lid
    s += `<path d="M${x0},${top}L${x1},${top}L${x1 + dx},${top + dy}L${x0 + dx},${top + dy}Z" fill="var(--byd-grey-top, #a2a5a9)" stroke="#6d7074" stroke-width=".6"/>`;
    s += box(top, bmuH, "var(--byd-grey, #8b8e92)", "var(--byd-grey-side, #6e7175)", "#5f6266");
    // connection panel on the side
    s += `<path d="M${x1 + 5},${top + 8}L${x1 + 21},${top + 1.5}V${top + 34}L${x1 + 5},${top + 40.5}Z" fill="#3e4144"/>`;
    s += `<path d="M${x1 + 8},${top + 12}L${x1 + 18},${top + 8}V${top + 22}L${x1 + 8},${top + 26}Z" fill="#cfd3d6" opacity=".85"/>`;
    // power button, logo, label
    s += `<circle cx="${x0 + 10}" cy="${top + 12}" r="3.2" fill="#c9ccd0" stroke="#5f6266" stroke-width=".6"/>`;
    s += `<ellipse cx="${x1 - 14}" cy="${top + 9}" rx="9.5" ry="5.2" fill="none" stroke="#e53935" stroke-width="1.2"/>`;
    s += `<text x="${x1 - 14}" y="${top + 11}" text-anchor="middle" font-size="5.6" font-weight="700" fill="#e53935" font-family="Arial, sans-serif">BYD</text>`;
    s += `<text x="${x0 + 6}" y="${top + bmuH - 6}" font-size="4.6" font-weight="700" letter-spacing=".4" fill="#d8dadd" font-family="Arial, sans-serif">PREMIUM</text>`;
    // status light
    const led = status.key === "unavailable" ? "#9e9e9e" : status.key === "idle" ? "#66bb6a" : status.color;
    s += `<circle class="led${status.key === "charge" || status.key === "force" ? " pulse" : ""}" cx="${x0 + 10}" cy="${top + 22}" r="1.6" fill="${led}"/>`;

    return `<svg viewBox="0 -2 140 ${mBottom + 42}" class="hvs" role="img" aria-label="BYD Battery-Box ${soc ?? ""} %">${s}</svg>`;
  }

  _renderInfo(d) {
    const t = this._t;
    const c = this._config;
    const st = this._status(d);
    const color = this._socColor(d.soc, d.minSoc);
    const socText = d.soc == null ? "–" : this._fmt(d.soc, 1);

    // time estimate
    let eta = "";
    if (d.capWh && d.soc != null && d.power != null && Math.abs(d.power) > 20) {
      if (d.power > 0) {
        const target = d.forcing ? this._activeTarget : 100;
        if (d.soc < target) {
          const h = (((target - d.soc) / 100) * d.capWh) / d.power;
          eta = target >= 100 ? t.full_in.replace("{d}", this._fmtDuration(h)) : t.target_in.replace("{p}", target).replace("{d}", this._fmtDuration(h));
        }
      } else if (!c.show_details && d.minSoc != null && d.soc > d.minSoc) {
        const h = (((d.soc - d.minSoc) / 100) * d.capWh) / -d.power;
        eta = t.reserve_in.replace("{d}", this._fmtDuration(h));
      }
    }

    const name = c.name ?? (this._devices?.battery && this._hass.devices?.[this._devices.battery]?.model) ?? t.name;
    const powerText = st.key !== "idle" && st.key !== "unavailable" && d.power != null ? ` · ${this._fmtPower(d.power)}` : "";

    let details = "";
    if (c.show_details) {
      const items = [];
      if (d.capWh && d.soc != null) {
        items.push([t.energy, `${this._fmt((d.soc / 100) * d.capWh / 1000, 2)} / ${this._fmtEnergy(d.capWh)}`, "soc"]);
        if (d.minSoc != null) {
          const rt = this._runtime(d);
          let sub = "";
          if (rt && rt.hours === 0) sub = t.runtime_none;
          else if (rt) sub = `${t.runtime.replace("{d}", this._fmtDuration(rt.hours))} · ${t["runtime_" + rt.basis].replace("{w}", this._fmtPower(rt.w)).replace("{m}", this._avgMinutes)}`;
          items.push([t.usable, this._fmtEnergy(Math.max(0, ((d.soc - d.minSoc) / 100) * d.capWh)), "soc", sub]);
        }
      }
      const v = num(this._state("voltage"));
      if (v != null) items.push([t.voltage, `${this._fmt(v, 0)} V`, "voltage"]);
      const temp = num(this._state("temperature"));
      if (temp != null) items.push([t.temperature, `${this._fmt(temp, 1)} °C`, "temperature"]);
      details = `<div class="details">${items
        .map(
          ([l, val, role, sub]) =>
            `<div class="detail${sub ? " wide" : ""}" data-entity="${esc(this._entities[role])}"><span>${esc(l)}</span><b>${esc(val)}</b>${
              sub ? `<small>${esc(sub)}</small>` : ""
            }</div>`
        )
        .join("")}</div>`;
    }

    return `
      <div class="name">${esc(name)}</div>
      <div class="soc" style="--soc-color:${color}" data-entity="${esc(this._entities.soc)}" role="button" tabindex="0">
        <span class="soc-val">${esc(socText)}</span><span class="soc-unit">%</span>
      </div>
      <div class="bar" style="--soc-color:${color}">
        <div class="bar-fill" style="width:${clamp(d.soc ?? 0, 0, 100)}%"></div>
        ${d.minSoc != null ? `<div class="bar-min" style="left:${clamp(d.minSoc, 0, 100)}%" title="${esc(t.reserve)} ${this._fmt(d.minSoc, 0)} %"></div>` : ""}
      </div>
      <div class="state" style="--state-color:${st.color}">
        <span class="state-icon">${svgIcon(st.icon, 16)}</span>
        <span>${esc(st.text)}${esc(powerText)}</span>
      </div>
      ${eta ? `<div class="eta">${esc(eta)}</div>` : ""}
      ${d.minSoc != null ? `<div class="reserve">${svgIcon(ICONS.shield, 13)} ${esc(t.reserve)} ${esc(this._fmt(d.minSoc, 0))} %</div>` : ""}
      ${details}`;
  }

  _renderControls(d) {
    const t = this._t;
    const c = this._config;
    const rows = [];

    // minimum reserve
    const minSt = this._state("min_soc");
    if (minSt) {
      const a = minSt.attributes;
      const min = Number(a.min ?? 0);
      const max = Number(a.max ?? 100);
      const step = Number(a.step ?? 1);
      const val = d.minSoc ?? min;
      const dis = !usable(minSt) ? " disabled" : "";
      rows.push(`
        <div class="ctrl">
          <div class="ctrl-head">
            <span class="ctrl-icon" style="--c:${COLORS.critical}">${svgIcon(ICONS.shield, 18)}</span>
            <div class="ctrl-text"><div class="ctrl-label">${esc(t.min_soc)}</div><div class="ctrl-desc">${esc(t.min_soc_desc)}</div></div>
            <div class="ctrl-value"><span class="min-val">${esc(this._fmt(val, 0))}</span> %</div>
          </div>
          <div class="slider-row">
            <button class="icon-btn min-dec" aria-label="−"${dis}>${svgIcon(ICONS.minus, 18)}</button>
            <input class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${val}" style="--p:${((val - min) / (max - min || 1)) * 100}%"${dis}>
            <button class="icon-btn min-inc" aria-label="+"${dis}>${svgIcon(ICONS.plus, 18)}</button>
          </div>
        </div>`);
    }

    // grid charging
    const gridSt = this._state("grid_charge");
    if (gridSt) {
      const on = this._value("grid_charge") === "on";
      rows.push(`
        <div class="ctrl">
          <div class="ctrl-head">
            <span class="ctrl-icon" style="--c:${COLORS.charge}">${svgIcon(ICONS.tower, 18)}</span>
            <div class="ctrl-text"><div class="ctrl-label">${esc(t.grid_charge)}</div><div class="ctrl-desc">${esc(t.grid_charge_desc)}</div></div>
            <button class="toggle${on ? " on" : ""}" role="switch" aria-checked="${on}" aria-label="${esc(t.grid_charge)}"${usable(gridSt) ? "" : " disabled"}><span></span></button>
          </div>
        </div>`);
    }

    // forced charging from grid
    if (c.show_force_charge) {
      const target = d.forcing ? this._activeTarget : this._selTarget;
      const power = clamp(Number(c.force_charge_power) || 100, 1, 100);
      const can = this._state("discharge_limit") && this._state("discharge_limit_switch");
      if (!can) {
        rows.push(`<div class="hint">${esc(t.force_missing)}</div>`);
      } else if (d.forcing) {
        const p = d.dl != null ? -d.dl : power;
        rows.push(`
          <div class="force active">
            <div class="force-info">
              <span class="ctrl-icon pulse" style="--c:${COLORS.force}">${svgIcon(ICONS.bolt, 18)}</span>
              <div class="ctrl-text">
                <div class="ctrl-label">${esc(t.force_active.replace("{p}", this._fmt(p, 0)))}</div>
                <div class="ctrl-desc">${esc(c.auto_stop ? t.force_auto_stop.replace("{p}", target) : t.force_manual_stop)}</div>
              </div>
            </div>
            <button class="btn stop">${svgIcon(ICONS.stop, 18)} ${esc(t.force_stop)}</button>
          </div>`);
      } else {
        const label = this._confirm ? t.force_confirm : target >= 100 ? t.force_start : t.force_start_target.replace("{p}", target);
        const full = d.soc != null && d.soc >= target;
        const gridOff = this._state("grid_charge") && this._value("grid_charge") !== "on";
        rows.push(`
          <div class="force">
            <div class="targets" role="radiogroup" aria-label="${esc(t.force_target)}">
              <span class="targets-label">${esc(t.force_target)}</span>
              ${this._targets
                .map(
                  (v) =>
                    `<button class="chip${v === target ? " sel" : ""}" role="radio" aria-checked="${v === target}" data-target="${v}"${
                      d.soc != null && d.soc >= v ? " disabled" : ""
                    }>${v} %</button>`
                )
                .join("")}
            </div>
            <button class="btn start${this._confirm ? " confirm" : ""}"${full ? " disabled" : ""}>${svgIcon(ICONS.bolt, 18)} ${esc(label)}</button>
            ${gridOff && !full ? `<div class="hint small">${esc(t.force_grid_hint)}</div>` : ""}
          </div>`);
      }
    }

    if (!rows.length) return "";
    return `<div class="controls"><div class="section-title">${esc(t.controls)}</div>${rows.join("")}</div>`;
  }

  _bind() {
    const root = this.shadowRoot;
    root.querySelectorAll("[data-entity]").forEach((el) => {
      if (!el.dataset.entity) return;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        fireEvent(this, "hass-more-info", { entityId: el.dataset.entity });
      });
    });

    const slider = root.querySelector(".slider");
    if (slider) {
      const label = root.querySelector(".min-val");
      const min = Number(slider.min);
      const max = Number(slider.max);
      const show = () => {
        label.textContent = this._fmt(Number(slider.value), 0);
        slider.style.setProperty("--p", `${((slider.value - min) / (max - min || 1)) * 100}%`);
      };
      const commit = (v) => {
        this._busy = false;
        const value = clamp(Number(v), min, max);
        if (value !== this._value("min_soc")) this._setNumber("min_soc", value);
        this._render();
      };
      slider.addEventListener("pointerdown", () => (this._busy = true));
      slider.addEventListener("input", () => {
        this._busy = true;
        show();
      });
      slider.addEventListener("change", () => commit(slider.value));
      slider.addEventListener("blur", () => {
        if (this._busy) commit(slider.value);
      });
      const step = Number(slider.step) || 1;
      root.querySelector(".min-dec")?.addEventListener("click", () => commit(Number(slider.value) - step));
      root.querySelector(".min-inc")?.addEventListener("click", () => commit(Number(slider.value) + step));
    }

    root.querySelector(".toggle")?.addEventListener("click", () => {
      this._setSwitch("grid_charge", this._value("grid_charge") !== "on");
      this._render();
    });

    root.querySelector(".btn.start")?.addEventListener("click", () => {
      if (!this._confirm) {
        this._confirm = true;
        clearTimeout(this._confirmTimer);
        this._confirmTimer = setTimeout(() => {
          this._confirm = false;
          this._render();
        }, 4000);
        this._render();
        return;
      }
      this._confirm = false;
      clearTimeout(this._confirmTimer);
      this._startForce();
    });
    root.querySelector(".btn.stop")?.addEventListener("click", () => this._stopForce());
    root.querySelectorAll(".chip").forEach((el) =>
      el.addEventListener("click", () => {
        this._target = Number(el.dataset.target);
        this._confirm = false;
        clearTimeout(this._confirmTimer);
        this._render();
      })
    );
  }
}

const STYLES = `
  :host { display: block; }
  ha-card { overflow: hidden; height: 100%; box-sizing: border-box; }
  .card-header { padding: 16px 16px 0; font-size: 20px; font-weight: 500; color: var(--ha-card-header-color, var(--primary-text-color)); }
  .content { padding: 16px; display: flex; flex-direction: column; gap: 16px; }
  .warning { color: var(--warning-color, #ffa600); }
  .hint { color: var(--secondary-text-color); font-size: 13px; }
  .hint.small { font-size: 12px; margin-top: 6px; text-align: center; }
  .section-title { font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--secondary-text-color); }
  button { font: inherit; }

  /* overview */
  .main { display: flex; gap: 16px; align-items: center; }
  .graphic { flex: none; width: 128px; cursor: pointer; }
  .hvs { display: block; width: 100%; height: auto; overflow: visible; }
  .led.pulse, .ctrl-icon.pulse { animation: pulse 1.6s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: .35; } }
  .info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .name { font-size: 13px; color: var(--secondary-text-color); font-weight: 500; }
  .soc { display: flex; align-items: baseline; gap: 2px; cursor: pointer; line-height: 1; }
  .soc-val { font-size: 46px; font-weight: 600; color: var(--primary-text-color); font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
  .soc-unit { font-size: 22px; font-weight: 500; color: var(--secondary-text-color); }
  .bar { position: relative; height: 8px; border-radius: 4px; background: var(--divider-color, #e0e0e0); margin: 2px 0 4px; }
  .bar-fill { position: absolute; inset: 0 auto 0 0; border-radius: 4px; background: var(--soc-color); transition: width .6s; }
  .bar-min { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: ${COLORS.critical}; border-radius: 1px; }
  .state { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
  .state-icon { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; color: var(--state-color);
    background: color-mix(in srgb, var(--state-color) 15%, transparent); }
  .eta { font-size: 13px; color: var(--secondary-text-color); margin-left: 28px; margin-top: -4px; }
  .reserve { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--secondary-text-color); }
  .reserve svg { color: ${COLORS.critical}; }
  .details { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 6px; margin-top: 6px; }
  .detail { display: flex; flex-direction: column; padding: 6px 8px; border-radius: 10px; cursor: pointer;
    background: var(--secondary-background-color, rgba(127,127,127,.08)); }
  .detail span { font-size: 11px; color: var(--secondary-text-color); }
  .detail b { font-size: 13px; font-weight: 600; color: var(--primary-text-color); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .detail small { font-size: 11px; color: var(--secondary-text-color); }
  .detail.wide { grid-column: 1 / -1; order: -1; }

  /* controls */
  .controls { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--divider-color, #e0e0e0); padding-top: 14px; }
  .ctrl { display: flex; flex-direction: column; gap: 8px; }
  .ctrl-head { display: flex; align-items: center; gap: 10px; }
  .ctrl-icon { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; color: var(--c);
    background: color-mix(in srgb, var(--c) 15%, transparent); }
  .ctrl-text { flex: 1; min-width: 0; }
  .ctrl-label { font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
  .ctrl-desc { font-size: 12px; color: var(--secondary-text-color); }
  .ctrl-value { font-size: 18px; font-weight: 600; color: var(--primary-text-color); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .slider-row { display: flex; align-items: center; gap: 6px; padding-left: 42px; }
  .slider { flex: 1; min-width: 0; -webkit-appearance: none; appearance: none; height: 6px; border-radius: 3px; margin: 0; cursor: pointer;
    background: linear-gradient(90deg, ${COLORS.critical} var(--p), var(--divider-color, #e0e0e0) var(--p)); }
  .slider::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; border-radius: 50%; background: #fff;
    border: 2px solid ${COLORS.critical}; box-shadow: 0 1px 3px rgba(0,0,0,.3); }
  .slider::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 2px solid ${COLORS.critical}; }
  .slider:disabled { opacity: .4; cursor: default; }
  .icon-btn { flex: none; width: 32px; height: 32px; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer;
    color: var(--primary-text-color); background: var(--secondary-background-color, rgba(127,127,127,.1)); }
  .icon-btn:disabled { opacity: .4; cursor: default; }
  .toggle { flex: none; position: relative; width: 44px; height: 24px; border-radius: 12px; border: 0; padding: 0; cursor: pointer;
    background: var(--disabled-text-color, #bdbdbd); transition: background .2s; }
  .toggle span { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff;
    box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: transform .2s; }
  .toggle.on { background: ${COLORS.charge}; }
  .toggle.on span { transform: translateX(20px); }
  .toggle:disabled { opacity: .4; cursor: default; }
  .force { margin-top: 2px; }
  .targets { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; flex-wrap: wrap; }
  .targets-label { font-size: 13px; color: var(--secondary-text-color); margin-right: auto; }
  .chip { min-width: 54px; padding: 6px 10px; border-radius: 16px; cursor: pointer; font-size: 13px; font-weight: 600;
    font-variant-numeric: tabular-nums; color: var(--primary-text-color); background: none;
    border: 1px solid var(--divider-color, #d0d0d0); }
  .chip.sel { color: #fff; background: ${COLORS.force}; border-color: ${COLORS.force}; }
  .chip:disabled { opacity: .35; cursor: default; }
  .force.active { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 12px;
    background: color-mix(in srgb, ${COLORS.force} 10%, transparent); border: 1px solid color-mix(in srgb, ${COLORS.force} 40%, transparent); }
  .force-info { display: flex; align-items: center; gap: 10px; }
  .btn { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 14px; border-radius: 12px;
    border: 0; cursor: pointer; font-size: 14px; font-weight: 600; color: #fff; background: ${COLORS.force}; transition: filter .15s; }
  .btn:hover { filter: brightness(1.08); }
  .btn.confirm { background: ${COLORS.low}; }
  .btn.stop { background: var(--card-background-color, #fff); color: ${COLORS.force}; border: 1px solid ${COLORS.force}; }
  .btn:disabled { opacity: .45; cursor: default; filter: none; }

  @media (max-width: 400px) {
    .graphic { width: 104px; }
    .soc-val { font-size: 38px; }
    .slider-row { padding-left: 0; }
  }
`;

/* ---------------------------------------------------------------- editor */

class BydBatteryCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    else this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;
    const lang = (this._hass.locale?.language || this._hass.language || "en").slice(0, 2);
    const labels = (I18N[lang] || I18N.en).editor;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => labels[s.name] || s.name;
      this._form.addEventListener("value-changed", (ev) => {
        const cfg = { ...ev.detail.value };
        // keep the YAML tidy: drop empty overrides
        if (cfg.entities) {
          const e = Object.fromEntries(Object.entries(cfg.entities).filter(([, v]) => v));
          if (Object.keys(e).length) cfg.entities = e;
          else delete cfg.entities;
        }
        this._config = cfg;
        fireEvent(this, "config-changed", { config: this._config });
      });
      this.appendChild(this._form);
    }
    const ent = (name, domain, extra = {}) => ({ name, selector: { entity: { domain, ...extra } } });
    this._form.hass = this._hass;
    this._form.schema = [
      { name: "battery_device", selector: { device: {} } },
      { name: "inverter_device", selector: { device: {} } },
      { type: "grid", name: "", schema: [{ name: "title", selector: { text: {} } }, { name: "name", selector: { text: {} } }] },
      {
        type: "grid",
        name: "",
        schema: [
          { name: "show_details", selector: { boolean: {} } },
          { name: "show_controls", selector: { boolean: {} } },
          { name: "show_force_charge", selector: { boolean: {} } },
          { name: "auto_stop", selector: { boolean: {} } },
        ],
      },
      { name: "force_charge_power", selector: { number: { min: 10, max: 100, step: 5, mode: "slider", unit_of_measurement: "%" } } },
      { name: "force_charge_target", selector: { number: { min: 20, max: 100, step: 5, mode: "slider", unit_of_measurement: "%" } } },
      { name: "modules", selector: { number: { min: 0, max: 10, step: 1, mode: "box" } } },
      {
        name: "runtime_basis",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "average", label: lang === "de" ? "Ø-Hausverbrauch (Mittelungsfenster)" : "Average house consumption (window)" },
              { value: "current", label: lang === "de" ? "Aktuellem Hausverbrauch" : "Current house consumption" },
            ],
          },
        },
      },
      { name: "average_minutes", selector: { number: { min: 5, max: 240, step: 5, mode: "box", unit_of_measurement: "min" } } },
      {
        type: "expandable",
        name: "entities",
        title: labels.entities,
        schema: [
          ent("soc", "sensor"),
          ent("power", "sensor"),
          ent("consumption", "sensor"),
          ent("voltage", "sensor"),
          ent("current", "sensor"),
          ent("temperature", "sensor"),
          ent("capacity", "sensor"),
          ent("min_soc_sensor", "sensor"),
          ent("min_soc", ["number", "input_number"]),
          ent("grid_charge", ["switch", "input_boolean"]),
          ent("discharge_limit", ["number", "input_number"]),
          ent("discharge_limit_switch", ["switch", "input_boolean"]),
        ],
      },
    ];
    this._form.data = { ...DEFAULTS, ...this._config };
  }
}

customElements.define("byd-battery-card", BydBatteryCard);
customElements.define("byd-battery-card-editor", BydBatteryCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "byd-battery-card",
  name: "BYD Battery Card",
  description: "BYD Battery-Box am Fronius GEN24: Ladestand, Mindestreserve, Netzladung und Schnellladen",
  preview: true,
  documentationURL: "https://github.com/zulu101/ha-byd-battery-card",
});

console.info(`%c BYD-BATTERY-CARD %c ${CARD_VERSION} `, "color:#fff;background:#e53935;font-weight:700", "color:#e53935;background:#fff");
