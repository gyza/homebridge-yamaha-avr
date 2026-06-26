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
import { YamahaAVRAccessory } from './accessory.js';
import { YamahaVolumeAccessory } from './volumeAccessory.js';
import { YamahaPowerAccessory } from './powerAccessory.js';
import { PLATFORM_NAME, PLUGIN_NAME } from './settings.js';
import { YamahaPureDirectAccessory } from './pureDirectAccessory.js';
export class YamahaAVRPlatform {
    constructor(log, config, api) {
        this.log = log;
        this.config = config;
        this.api = api;
        this.Service = this.api.hap.Service;
        this.Characteristic = this.api.hap.Characteristic;
        this.platformAccessories = [];
        this.externalAccessories = [];
        this.log.debug('Finished initializing platform:', this.config.name);
        this.api.on('didFinishLaunching', () => {
            if (!this.config.ip) {
                this.log.error('IP address has not been set.');
                return;
            }
            this.discoverAVR();
        });
    }
    configureAccessory(accessory) {
        this.log.info('Loading accessory from cache:', accessory.displayName);
        this.platformAccessories.push(accessory);
    }
    discoverAVR() {
        var _a;
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const baseApiUrl = `http://${this.config.ip}/YamahaExtendedControl/v1`;
                const deviceInfoResponse = yield fetch(`${baseApiUrl}/system/getDeviceInfo`);
                const deviceInfo = (yield deviceInfoResponse.json());
                const featuresResponse = yield fetch(`${baseApiUrl}/system/getFeatures`);
                const features = (yield featuresResponse.json());
                if (deviceInfo.response_code !== 0) {
                    throw new Error();
                }
                const device = {
                    displayName: (_a = this.config.name) !== null && _a !== void 0 ? _a : `Yamaha ${deviceInfo.model_name}`,
                    modelName: deviceInfo.model_name,
                    systemId: deviceInfo.system_id,
                    firmwareVersion: deviceInfo.system_version,
                    baseApiUrl,
                };
                if (this.config.enablePureDirectSwitch) {
                    yield this.createPureDirectAccessory(device);
                }
                yield this.createZoneAccessories(device, 'main');
                features.zone.length > 1 && (yield this.createZoneAccessories(device, 'zone2'));
                features.zone.length > 2 && (yield this.createZoneAccessories(device, 'zone3'));
                features.zone.length > 3 && (yield this.createZoneAccessories(device, 'zone4'));
                if (this.externalAccessories.length > 0) {
                    this.api.publishExternalAccessories(PLUGIN_NAME, this.externalAccessories);
                }
            }
            catch (_b) {
                this.log.error(`
        Failed to get system config from ${this.config.name}. Please verify the AVR is connected and accessible at ${this.config.ip}
      `);
            }
        });
    }
    createZoneAccessories(device, zone) {
        return __awaiter(this, void 0, void 0, function* () {
            if (zone !== 'main' && !this.config[`${zone}Enabled`]) {
                return;
            }
            const avrAccessory = yield this.createAVRAccessory(device, zone);
            this.externalAccessories.push(avrAccessory);
            if (this.config.volumeAccessoryEnabled) {
                yield this.createVolumeAccessory(device, zone);
            }
            if (this.config.powerAccessoryEnabled) {
                yield this.createPowerAccessory(device, zone);
            }
        });
    }
    createAVRAccessory(device, zone) {
        return __awaiter(this, void 0, void 0, function* () {
            let uuid = `${device.systemId}_${this.config.ip}`;
            if (zone !== 'main') {
                uuid = `${uuid}_${zone}`;
            }
            uuid = this.api.hap.uuid.generate(uuid);
            const accessory = new this.api.platformAccessory(`${device.displayName} ${zone}`, uuid, 34 /* this.api.hap.Categories.AUDIO_RECEIVER */);
            accessory.context = { device };
            new YamahaAVRAccessory(this, accessory, zone);
            return accessory;
        });
    }
    createVolumeAccessory(device, zone) {
        return __awaiter(this, void 0, void 0, function* () {
            let uuid = `${device.systemId}_${this.config.ip}_volume`;
            if (zone !== 'main') {
                uuid = `${uuid}_${zone}`;
            }
            uuid = this.api.hap.uuid.generate(uuid);
            const accessory = new this.api.platformAccessory(`AVR Vol. ${zone}`, uuid, 5 /* this.api.hap.Categories.LIGHTBULB */);
            accessory.context = { device };
            new YamahaVolumeAccessory(this, accessory, zone);
            const existingAccessory = this.platformAccessories.find((accessory) => accessory.UUID === uuid);
            if (existingAccessory) {
                this.api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [existingAccessory]);
            }
            this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [accessory]);
        });
    }
    createPowerAccessory(device, zone) {
        return __awaiter(this, void 0, void 0, function* () {
            let uuid = `${device.systemId}_${this.config.ip}_power`;
            if (zone !== 'main') {
                uuid = `${uuid}_${zone}`;
            }
            uuid = this.api.hap.uuid.generate(uuid);
            const accessory = new this.api.platformAccessory(`AVR Power ${zone}`, uuid, 8 /* this.api.hap.Categories.SWITCH */);
            accessory.context = { device };
            new YamahaPowerAccessory(this, accessory, zone);
            const existingAccessory = this.platformAccessories.find((accessory) => accessory.UUID === uuid);
            if (existingAccessory) {
                this.api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [existingAccessory]);
            }
            this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [accessory]);
        });
    }
    createPureDirectAccessory(device) {
        return __awaiter(this, void 0, void 0, function* () {
            const uuid = this.api.hap.uuid.generate(`${device.systemId}_${this.config.ip}_pureDirect`);
            const accessory = new this.api.platformAccessory('AVR Pure Direct', uuid, 8 /* this.api.hap.Categories.SWITCH */);
            accessory.context = { device };
            new YamahaPureDirectAccessory(this, accessory);
            const existingAccessory = this.platformAccessories.find((accessory) => accessory.UUID === uuid);
            if (existingAccessory) {
                this.api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [existingAccessory]);
            }
            this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [accessory]);
        });
    }
}
