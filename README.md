# BYD Battery Card

Lovelace-Karte für eine **BYD Battery-Box Premium HVS/HVM** an einem **Fronius GEN24** (Integration „Fronius“ mit Modbus-Speichersteuerung). Sie zeigt und steuert:

- **Grafik der Battery-Box**: Die Module füllen sich mit dem Ladestand. Die Mindestreserve ist als rote Linie markiert, beim Laden läuft eine Animation.
- **Ladestand** mit Status (Lädt / Entlädt / Ruhezustand / Zwangsladung), Leistung und Restzeit bis voll oder bis zur Reserve
- **Messwerte**: gespeicherte und bis zur Reserve nutzbare Energie, Spannung, Temperatur
- **Geschätzte Restlaufzeit** bis zur Reserve: beim Entladen mit der aktuellen Entladeleistung, sonst mit dem durchschnittlichen Hausverbrauch der letzten 30 Minuten
- **Mindestladestand einstellen** (Schieberegler und −/+)
- **Laden aus dem Netz** erlauben oder verbieten
- **Schnell aus dem Netz laden** (Zwangsladung): Ziel direkt auf der Karte wählen (80 / 90 / 100 %), mit Bestätigung und einstellbarer Leistung

Keine Abhängigkeiten, Deutsch und Englisch, Hell- und Dunkelmodus, visueller Editor.

## Voraussetzungen

| Gerät | Entitäten | Zweck |
| :--- | :--- | :--- |
| BYD Battery-Box (Fronius-Integration) | Ladezustand, Spannung DC, Stromstärke DC, Temperatur, Maximale Kapazität, MinRsvPct | Anzeige |
| SolarNet (Fronius-Integration, optional) | Leistung Verbrauch | Restlaufzeit im Ruhezustand |
| Fronius-Wechselrichter (Modbus) | `number` Mindestreserve der Batterie, `switch` Batterieladung aus dem Netz, `number` Grenzwert für die Entladeleistung der Batterie, `switch` Begrenzung der Entladeleistung der Batterie | Steuerung |

Am Wechselrichter muss die Modbus-Steuerung (Modbus TCP, „Wechselrichter-Steuerung über Modbus“) aktiviert sein.

## Installation

### HACS (benutzerdefiniertes Repository)

1. HACS → ⋮ → **Benutzerdefinierte Repositories** → `https://github.com/zulu101/ha-byd-battery-card`, Typ **Dashboard**.
2. **BYD Battery Card** installieren und den Browser neu laden.

### Manuell

1. `byd-battery-card.js` nach `config/www/byd-battery-card.js` kopieren.
2. **Einstellungen → Dashboards → ⋮ → Ressourcen → Ressource hinzufügen**
   URL `/local/byd-battery-card.js`, Typ **JavaScript-Modul**.
3. Browser neu laden (ggf. Cache leeren).

## Konfiguration

Im Dashboard **Karte hinzufügen → BYD Battery Card**. Batterie und Wechselrichter werden automatisch erkannt.

```yaml
type: custom:byd-battery-card
```

| Option | Typ | Standard | Beschreibung |
| :--- | :--- | :--- | :--- |
| `battery_device` | string | automatisch | Gerät der BYD Battery-Box |
| `inverter_device` | string | automatisch | Fronius-Wechselrichter mit den Modbus-Steuer-Entitäten |
| `title` | string | – | Überschrift der Karte |
| `name` | string | Modell | Name über dem Ladestand |
| `show_details` | bool | `true` | Messwerte anzeigen |
| `show_controls` | bool | `true` | Steuerung anzeigen |
| `show_force_charge` | bool | `true` | Schnellladen-Knopf anzeigen |
| `force_charge_power` | number | `100` | Ladeleistung der Zwangsladung in % der maximalen Leistung |
| `force_charge_target` | number | `100` | Vorausgewähltes Ziel der Zwangsladung |
| `force_charge_targets` | list | `[80, 90, 100]` | Ziele, die auf der Karte zur Auswahl stehen |
| `auto_stop` | bool | `true` | Zwangsladung beim Ziel-Ladestand beenden (siehe unten) |
| `runtime_basis` | string | `average` | Restlaufzeit, wenn der Akku gerade nicht entlädt: `average` = Ø-Hausverbrauch über `average_minutes` (aus der Langzeitstatistik), `current` = aktueller Hausverbrauch |
| `average_minutes` | number | `30` | Mittelungsfenster für den Hausverbrauch in Minuten (5–240) |
| `modules` | number | `0` | Anzahl Module in der Grafik (`0` = aus Kapazität ÷ 2,56 kWh) |
| `entities` | map | – | Entitäten einzeln festlegen. Rollen: `soc`, `power`, `consumption`, `voltage`, `current`, `temperature`, `capacity`, `min_soc_sensor`, `min_soc`, `grid_charge`, `discharge_limit`, `discharge_limit_switch` |

### Beispiel: 80 % vorausgewählt, halbe Leistung, ohne Messwerte

```yaml
type: custom:byd-battery-card
title: Hausakku
show_details: false
force_charge_power: 50
force_charge_target: 80
```

### Beispiel: Entitäten manuell zuordnen

```yaml
type: custom:byd-battery-card
entities:
  soc: sensor.byd_battery_box_premium_hv_ladezustand
  min_soc: number.wechselrichter_mindestreserve_der_batterie
  grid_charge: switch.wechselrichter_batterieladung_aus_dem_netz
  discharge_limit: number.wechselrichter_grenzwert_fur_die_entladeleistung_der_batterie
  discharge_limit_switch: switch.wechselrichter_begrenzung_der_entladeleistung_der_batterie
```

## So funktioniert die Zwangsladung

Über dem Lade-Knopf wählst du das Ziel (**Laden bis 80 % · 90 % · 100 %**). Vorausgewählt ist `force_charge_target`. Liegt der Akku schon darüber, ist das nächsthöhere Ziel gewählt. Ziele, die der Akku schon erreicht hat, sind ausgegraut.

Der GEN24 lädt die Batterie aus dem Netz, wenn die **Entladeleistung auf einen negativen Wert begrenzt** wird. Ein Tipp auf „Jetzt aus dem Netz vollladen“ (bzw. „… auf 80 % laden“) und ein zweiter zur Bestätigung lösen Folgendes aus:

1. **Batterieladung aus dem Netz** wird eingeschaltet, falls sie aus ist.
2. **Grenzwert für die Entladeleistung** wird auf `−force_charge_power` % gesetzt (Standard −100 %).
3. **Begrenzung der Entladeleistung** wird eingeschaltet.

Beim Stoppen stellt die Karte den Zustand von vorher wieder her: die Begrenzung, den Grenzwert und die Netzladung. Den Zustand merkt sich der Browser, in dem gestartet wurde. Wird in einem anderen Browser gestoppt, schaltet die Karte nur die Begrenzung aus.

Der Wechselrichter selbst kennt kein Ziel, er lädt, bis die Zwangsladung beendet wird. Solange sie läuft, entlädt die Batterie nicht. Mit `auto_stop` beendet die Karte die Ladung beim gewählten Ziel. Das klappt aber nur, solange ein Dashboard mit der Karte offen ist, und zwar in dem Browser, in dem gestartet wurde (andere Browser kennen das gewählte Ziel nicht und nehmen `force_charge_target`). Zuverlässiger ist eine zusätzliche Automation. Sie beendet die Zwangsladung bei 100 %, für ein anderes festes Ziel `above` anpassen:

```yaml
alias: BYD Zwangsladung bei 100 % beenden
triggers:
  - trigger: numeric_state
    entity_id: sensor.byd_battery_box_premium_hv_ladezustand
    above: 99.5
conditions:
  - condition: state
    entity_id: switch.wechselrichter_begrenzung_der_entladeleistung_der_batterie
    state: "on"
  - condition: numeric_state
    entity_id: number.wechselrichter_grenzwert_fur_die_entladeleistung_der_batterie
    below: 0
actions:
  - action: switch.turn_off
    target:
      entity_id: switch.wechselrichter_begrenzung_der_entladeleistung_der_batterie
```

## Restlaufzeit

Die Kachel „Nutzbar bis Reserve“ zeigt, wie lange die Energie oberhalb des Mindestladestands noch reicht:

- **Akku entlädt:** nutzbare Energie ÷ aktuelle Entladeleistung
- **Ruhezustand oder Laden:** nutzbare Energie ÷ durchschnittlicher Hausverbrauch der letzten 30 Minuten (`average_minutes`). So gleichen sich kurze Spitzen wie Wasserkocher oder Föhn aus, die Schätzung folgt aber trotzdem dem, was gerade im Haus läuft. Den Durchschnitt holt die Karte alle 5 Minuten aus der Langzeitstatistik, die in 5-Minuten-Schritten gespeichert ist. Gibt es ihn nicht, nimmt sie den aktuellen Verbrauch.

Den Verbrauchssensor findet die Karte über die Fronius-Integration (SolarNet „Leistung Verbrauch“) von selbst. Für einen anderen Sensor: `entities: { consumption: sensor.xyz }`. Er muss eine Langzeitstatistik haben (`state_class: measurement`), sonst gilt der aktuelle Wert.

Ein Tipp auf die Grafik, den Ladestand oder einen Messwert öffnet den Detaildialog des Sensors.

## Hinweis zur Grafik

Die Battery-Box ist als eigene SVG-Zeichnung nachempfunden, es ist kein Produktfoto. „BYD“ und „Battery-Box“ sind Marken der BYD Company Ltd. Dieses Projekt steht in keiner Verbindung zu BYD oder Fronius.

## Entwicklung

`demo/index.html` rendert die Karte mit einem Schnappschuss echter Werte und simuliert die Steuerung (Szenarien: Ruhezustand, PV lädt, Entlädt, Zwangsladung, Voll, Nicht verfügbar):

```bash
python3 -m http.server 8766
```

Dann `http://127.0.0.1:8766/demo/` öffnen.
