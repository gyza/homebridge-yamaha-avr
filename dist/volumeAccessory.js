Note: This is a restricted shell, sudo cannot be used here.

Homebridge Terminal

Node.js Version: v24.15.0
Node.js Path: /opt/homebridge/bin/node
Plugin Path: /var/lib/homebridge/node_modules

Update Homebridge APT package: hb-service update-homebridge
Update Node.js: hb-service update-node

Install Plugin: hb-service add homebridge-plugin-name
Remove Plugin: hb-service remove homebridge-plugin-name

]0;root@DXP4800PLUS: /var/lib/homebridgeroot@DXP4800PLUS:/var/lib/homebridge $ cat '/var/lib/homebridge/node_modules/homebridge-yamaha-avr/dist/volumeAccessory.js'
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import fetch from 'node-fetch';
import { getZoneStatus } from './utils/getZoneStatus.js';
export class YamahaVolumeAccessory {
    constructor(platform, accessory, zone) {
        this.platform = platform;
        this.accessory = accessory;
        this.zone = zone;
        // set the AVR accessory information
        this.accessory
            .getService(this.platform.Service.AccessoryInformation)
            .setCharacteristic(this.platform.Characteristic.Manufacturer, 'Yamaha')
            .setCharacteristic(this.platform.Characteristic.Model, this.accessory.context.device.modelName)
            .setCharacteristic(this.platform.Characteristic.SerialNumber, this.accessory.context.device.systemId)
            .setCharacteristic(this.platform.Characteristic.FirmwareRevision, `${this.accessory.context.device.firmwareVersion}`);
        this.service = this.accessory.addService(this.platform.Service.Fan);
        this.baseApiUrl = this.accessory.context.device.baseApiUrl;
        this.init();
        // regularly ping the AVR to keep power/input state syncronised
        setInterval(this.updateState.bind(this), 5000);
    }
    init() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.createService();
            }
            catch (err) {
                this.platform.log.error(err);
            }
        });
    }
    createService() {
        return __awaiter(this, void 0, void 0, function* () {
            this.service.setCharacteristic(this.platform.Characteristic.On, true);
            // Mute Get/Set
            this.service
                .getCharacteristic(this.platform.Characteristic.On)
                .onSet(this.setMute.bind(this))
                .onGet(this.getMute.bind(this));
            // Volume Get/Set
            this.service
                .getCharacteristic(this.platform.Characteristic.RotationSpeed)
                .onSet(this.setVolume.bind(this))
                .onGet(this.getVolume.bind(this));
        });
    }
    updateState() {
        return __awaiter(this, void 0, void 0, function* () {
            const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
            if (!zoneStatus) {
                return;
            }
            this.service.updateCharacteristic(this.platform.Characteristic.On, !zoneStatus.mute);
            this.service.updateCharacteristic(this.platform.Characteristic.RotationSpeed, (zoneStatus.volume / zoneStatus.max_volume) * 100);
        });
    }
    getMute() {
        return __awaiter(this, void 0, void 0, function* () {
            const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
            if (!zoneStatus) {
                return false;
            }
            return !zoneStatus.mute;
        });
    }
    setMute(state) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const setMuteResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/setMute?enable=${!state}`);
                const responseJson = (yield setMuteResponse.json());
                if (responseJson.response_code !== 0) {
                    throw new Error('Failed to set zone mute');
                }
            }
            catch (error) {
                this.platform.log.error(error.message);
            }
        });
    }
    getVolume() {
        return __awaiter(this, void 0, void 0, function* () {
            const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
            if (!zoneStatus) {
                return 50;
            }
            return (zoneStatus.volume / zoneStatus.max_volume) * 100;
        });
    }
    setVolume(state) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
                if (!zoneStatus) {
                    return;
                }
                const setVolumeResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/setVolume?volume=${((Number(state) * zoneStatus.max_volume) / 100).toFixed(0)}`);
                const responseJson = (yield setVolumeResponse.json());
                if (responseJson.response_code !== 0) {
                    throw new Error(`Failed to set zone volume`);
                }
            }
            catch (error) {
                this.platform.log.error(error.message);
            }
        });
    }
}
//# sourceMappingURL=volumeAccessory.js.map]0;root@DXP4800PLUS: /var/lib/homebridgeroot@DXP4800PLUS:/var/lib/homebridge $ echo __HB_DONE_7hjte3fxgvk__
__HB_DONE_7hjte3fxgvk__
]0;root@DXP4800PLUS: /var/lib/homebridgeroot@DXP4800PLUS:/var/lib/homebridge $ 