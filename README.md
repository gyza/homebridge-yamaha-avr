# homebridge-yamaha-avr (Patched Fork)

This is a backup of the locally patched `homebridge-yamaha-avr` v3.0.1 used for a **Yamaha RX-V685** at `10.10.1.135`.

## Patches Applied (Currently Lost — Re-apply Needed)

The following patches were previously applied on 2026-04-17 but were **overwritten by an npm install/update** on 2026-06-25. The current files in this repo reflect the stock npm-installed state.

### 1. Volume Accessory → Lightbulb

**File:** `dist/volumeAccessory.js`
- Change `this.platform.Service.Fan` → `this.platform.Service.Lightbulb`
- This makes the volume slider use a Lightbulb Brightness characteristic instead of a Fan RotationSpeed

**File:** `dist/platform.js`
- In `createVolumeAccessory`, change `this.api.hap.Categories.FAN` → `this.api.hap.Categories.LIGHTBULB`

### 2. Power Accessory (New File)

**New file:** `dist/powerAccessory.js`
- A Switch accessory that controls the AVR's power state directly
- Uses `/YamahaExtendedControl/v1/<zone>/setPower?power=on|standby`
- Polls every 5 seconds to sync state

**File:** `dist/platform.js`
- Add import: `import { YamahaPowerAccessory } from './powerAccessory.js';`
- Add method `createPowerAccessory()` similar to `createPureDirectAccessory()`
- Call it when `this.config.powerAccessoryEnabled` is true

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
├── AVR Vol. main (Fan/Lightbulb — volume slider)
└── AVR Power main (Switch — power on/off) [PATCHED]
```

## Gotcha

Installing or updating any plugin via `hb-service` or the Web UI will refresh `node_modules/homebridge-yamaha-avr/` from npm and **wipe these patches**. Always re-apply after any plugin update.
