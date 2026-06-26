var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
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
export class YamahaPowerAccessory {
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
        this.service = this.accessory.addService(this.platform.Service.Switch);
        this.baseApiUrl = this.accessory.context.device.baseApiUrl;
        this.init();
        // regularly ping the AVR to keep power state syncronised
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
            this.service
                .getCharacteristic(this.platform.Characteristic.On)
                .onSet(this.setPower.bind(this))
                .onGet(this.getPower.bind(this));
        });
    }
    updateState() {
        return __awaiter(this, void 0, void 0, function* () {
            const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
            if (!zoneStatus) {
                return;
            }
            this.service.updateCharacteristic(this.platform.Characteristic.On, zoneStatus.power === 'on');
        });
    }
    getPower() {
        return __awaiter(this, void 0, void 0, function* () {
            const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
            if (!zoneStatus) {
                return false;
            }
            return zoneStatus.power === 'on';
        });
    }
    setPower(state) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const powerState = state ? 'on' : 'standby';
                const setPowerResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/setPower?power=${powerState}`);
                const responseJson = (yield setPowerResponse.json());
                if (responseJson.response_code !== 0) {
                    throw new Error('Failed to set zone power');
                }
            }
            catch (error) {
                this.platform.log.error(error.message);
            }
        });
    }
}
