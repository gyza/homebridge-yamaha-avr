# homebridge-yamaha-avr (Patched Fork)

This is a backup of the locally patched `homebridge-yamaha-avr` v3.0.1 used for a **Yamaha RX-V685** at `10.10.1.135`.

## Patches Applied

The following patches are currently applied on top of stock v3.0.1:

### 1. Volume Accessory → Lightbulb

**File:** `dist/volumeAccessory.js`
- Changed `this.platform.Service.Fan` → `this.platform.Service.Lightbulb`
- Changed `Characteristic.RotationSpeed` → `Characteristic.Brightness`
- This makes the volume slider use a Lightbulb Brightness characteristic instead of a Fan RotationSpeed

**File:** `dist/platform.js`
- In `createVolumeAccessory`, changed `this.api.hap.Categories.FAN` → `this.api.hap.Categories.LIGHTBULB`

### 2. Power Accessory (New File)

**New file:** `dist/powerAccessory.js`
- A Switch accessory that controls the AVR's power state directly
- Uses `/YamahaExtendedControl/v1/<zone>/setPower?power=on|standby`
- Polls every 5 seconds to sync state

**File:** `dist/platform.js`
- Added import: `import { YamahaPowerAccessory } from './powerAccessory.js';`
- Added method `createPowerAccessory()` similar to `createPureDirectAccessory()`
- Called when `this.config.powerAccessoryEnabled` is true

### Config to enable patched features
```json
{
  "platform": "yamaha-avr",
  "ip": "10.10.1.135",
  "name": "Yamaha RX-V685",
  "volumeAccessoryEnabled": true,
  "powerAccessoryEnabled": true
}
```

## Original Source

https://github.com/ACDR/homebridge-yamaha-avr

## Architecture

```
Yamaha AVR Platform (child bridge)
├── Yamaha AVR main (Television/AudioReceiver)
├── AVR Vol. main (Lightbulb — volume slider) [PATCHED]
└── AVR Power main (Switch — power on/off) [PATCHED]
```

## Gotcha

Installing or updating any plugin via `hb-service` or the Web UI will refresh `node_modules/homebridge-yamaha-avr/` from npm and **wipe these patches**. Always re-apply after any plugin update. The clean source lives in this GitHub repo.
