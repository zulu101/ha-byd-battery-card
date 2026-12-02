# BYD Battery-Box HVS Card (Fronius Gen24)

Eine Lovelace-Card für Home Assistant, die eine **BYD Battery-Box Premium HVS** an einem **Fronius Gen24** anzeigt und steuert.

![Vorschau](preview.png)

## Funktionen

| Funktion | Umsetzung |
|---|---|
| Aktueller Ladestand | großer %-Wert und Füllstand in der HVS-Grafik, grün / orange (< 25 %) / rot (≤ Mindestladestand) |
| Mindestladestand anzeigen | Wert in der Liste und rote, gestrichelte Linie in der Grafik |
| Mindestladestand einstellen | Schieberegler, ruft `number.set_value` auf |
| Laden aus dem Netz | Schalter: Modus `Charge from Grid` mit einstellbarer Leistung (Standard 3000 W); ein zweiter Klick stellt zurück auf `Auto` |
| Schnell voll laden | Modus `Charge from Grid` mit maximaler Leistung; eine Automation stellt bei 100 % zurück auf `Auto` |
| Grafik der BYD HVS | **Produktfoto** (`image`) mit perspektivisch eingefärbten Modulen. Ohne Foto: eigene SVG-Zeichnung mit 2–5 Modulen |

Zusätzlich zeigt die Card die Lade- bzw. Entladeleistung, die gespeicherte Energie in kWh und den aktuellen Speichermodus. Ein Klick auf einen Wert öffnet den More-Info-Dialog der Entität.

## ⚠️ Wichtig: Die Fronius-Integration kann nur lesen

Die offizielle **Fronius-Integration** in Home Assistant nutzt die *Solar API*. Darüber kann sie Werte nur lesen, zum Beispiel den Ladestand. Um den Mindestladestand zu ändern oder aus dem Netz zu laden, braucht es **Modbus TCP**. Am einfachsten geht das mit der HACS-Integration **[fronius_modbus](https://github.com/redpomodoro/fronius_modbus)**. Sie stellt diese Entitäten bereit:

- `select` **Storage Control Mode** mit den Optionen `Auto`, `Charge from Grid`, `Discharge to Grid`, `Block discharging` …
- `number` **Minimum Reserve** (heißt in der Fronius-Weboberfläche „Reserve Capacity“)
- `number` **Grid Charge Power** (W)

**Einstellungen am Wechselrichter** (Weboberfläche des Gen24):

1. *Kommunikation → Modbus*: „Wechselrichter-Steuerung über Modbus“ bzw. „Control secondary inverter via Modbus TCP“ aktivieren, „Steuerung erlauben“ einschalten und als SunSpec Model Type **`int + SF`** wählen.
2. Zeitabhängige Batteriesteuerung (Lade-/Entladepläne) **deaktivieren**.
3. Das Laden der Batterie aus dem öffentlichen Netz **zulassen** (unter *Batteriemanagement*).
4. Die Firmware muss mindestens **1.34.6-1** sein.

## Installation

### Über HACS

*HACS → ⋮ → Benutzerdefinierte Repositories* → URL dieses Repos, Typ **Dashboard** → „BYD Battery-Box HVS Card“ installieren. Weiter mit Schritt 3.

### Manuell

1. Kopiere `byd-battery-card.js` nach `/config/www/byd-battery-card.js`.
2. Füge die Datei unter *Einstellungen → Dashboards → ⋮ → Ressourcen* hinzu:
   - URL: `/local/byd-battery-card.js`
   - Typ: **JavaScript-Modul**
3. Optional, aber für „Schnell voll laden“ empfohlen: Kopiere `byd_battery_package.yaml` nach `/config/packages/`. Das Package legt `input_boolean.byd_schnellladung` und die Automationen an, die bei 100 % (oder spätestens nach 4 h) zurück auf `Auto` stellen.
4. Lade den Browser neu (Strg+F5) und füge die Card hinzu.

## Produktfoto verwenden

1. Kopiere das Foto der HVS (freigestellt, 1333 × 2000 px, transparenter Hintergrund) nach `/config/www/byd-hvs.webp`.
2. Trage es in der Card ein: `image: /local/byd-hvs.webp`.

Die Card legt eine halbtransparente Füllung über die Vorderseite der Module. Die Füllung folgt der Perspektive des Fotos und wird darunter gemischt (Mischmodus *multiply*), damit Kanten und Griffe sichtbar bleiben. Die Linie für den Mindestladestand läuft ebenfalls schräg mit, und der Taster an der BCU leuchtet in der Zustandsfarbe.

Wenn du ein anderes Foto nimmst, passe die Eckpunkte der Modul-Vorderseite in Pixeln an:

```yaml
image: /local/mein-foto.png
image_geometry:
  width: 1333          # Bildbreite in px
  height: 2000         # Bildhöhe in px
  viewBox: "270 280 790 1700"   # angezeigter Ausschnitt: x y Breite Höhe
  xl: 303              # linke Kante der Modulfront
  xr: 873              # rechte Kante (Übergang zur Seitenfläche)
  topL: 558            # oberes Ende links (Unterkante der BCU)
  topR: 526            # oberes Ende rechts
  botL: 1613           # unteres Ende links (Oberkante des Sockels)
  botR: 1708           # unteres Ende rechts
  led: { x: 330, y: 412, r: 13 }  # Taster an der BCU
```

> Das Foto liegt nicht im Repository, weil die Bildrechte bei BYD liegen. Für das eigene Dashboard bindest du es lokal ein.

## Konfiguration

```yaml
type: custom:byd-battery-card
name: BYD HVS 10.2
model: "10.2"                     # 5.1 | 7.7 | 10.2 | 12.8 -> 2–5 Module
image: /local/byd-hvs.webp        # optional: Produktfoto statt SVG-Zeichnung
# --- Lesen (Fronius-Integration) ---
soc_entity: sensor.byd_battery_box_premium_hv_state_of_charge
power_entity: sensor.solarnet_power_battery      # optional
# --- Steuern (fronius_modbus) ---
min_soc_entity: number.fronius_minimum_reserve
mode_entity: select.fronius_storage_control_mode
grid_charge_power_entity: number.fronius_grid_charge_power
fast_charge_entity: input_boolean.byd_schnellladung
# --- Optionen ---
grid_charge_power: 3000           # W bei normaler Netzladung
fast_charge_power: 10000          # W bei Schnellladung (wird auf das max der Entität begrenzt)
```

> Die Entity-IDs hängen von deiner Installation ab. Prüfe sie unter *Einstellungen → Geräte & Dienste → Entitäten*.

### Alle Optionen

| Option | Standard | Beschreibung |
|---|---|---|
| `soc_entity` | – (**Pflicht**) | Sensor für den Ladestand in % |
| `min_soc_entity` | – | `number` oder `input_number` für den Mindestladestand |
| `mode_entity` | – | `select` für den Speichermodus |
| `grid_charge_power_entity` | – | `number` für die Netzladeleistung |
| `power_entity` | – | Sensor für die Batterieleistung in W |
| `invert_power` | `false` | Vorzeichen umdrehen. Die Fronius-Integration liefert + = Entladen; die Card zeigt + = Laden. |
| `fast_charge_entity` | – | `input_boolean`, das anzeigt, ob gerade schnell geladen wird |
| `auto_option` | `Auto` | Option für den Normalbetrieb |
| `grid_charge_option` | `Charge from Grid` | Option für die Netzladung |
| `grid_charge_power` | `3000` | W bei normaler Netzladung |
| `fast_charge_power` | `10000` | W bei Schnellladung |
| `image` | – | Pfad zum Produktfoto, z. B. `/local/byd-hvs.webp` |
| `image_geometry` | Werte für das Standardfoto | Eckpunkte der Modulfront im Foto (siehe oben) |
| `model` / `modules` | `10.2` / – | Anzahl der Module in der Grafik |
| `capacity_kwh` | Module × 2,56 | Kapazität für die kWh-Anzeige |
| `min_soc_min` / `min_soc_max` / `min_soc_step` | `5` / `80` / `1` | Bereich des Schiebereglers |
| `grid_charge_action`, `fast_charge_action`, `stop_action` | – | Eigene Aktionen statt der eingebauten Logik, z. B. `{service: script.byd_netzladung, data: {...}}`. Damit funktioniert die Card auch mit selbst geschriebenen Modbus-Skripten. |

## Hinweise

- Laut fronius_modbus muss **zuerst der Modus** und **danach die Leistung** gesetzt werden. Die Card hält diese Reihenfolge ein.
- Nach den Angaben von fronius_modbus ist die Netzladung durch die Hardware auf effektiv **etwa 50 % der Nennleistung** begrenzt.
- Wenn im *EVU-Editor* die IO-Steuerung oder die dynamische Leistungsreduzierung Vorrang vor Modbus hat, ignoriert der Wechselrichter die Befehle.
