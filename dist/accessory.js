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
import { StorageService } from './storageService.js';
import { MainZoneRemoteCode, } from './types.js';
import { getZoneStatus } from './utils/getZoneStatus.js';
export class YamahaAVRAccessory {
    constructor(platform, accessory, zone) {
        this.platform = platform;
        this.accessory = accessory;
        this.zone = zone;
        this.inputServices = [];
        this.state = {
            isPlaying: true,
            inputs: [],
            connectionError: false,
        };
        this.cacheDirectory = this.platform.config.cacheDirectory
            ? `${this.platform.config.cacheDirectory}/${this.zone}`.replace('//', '/')
            : this.platform.api.user.storagePath() + '/.yamahaAVR/' + this.zone;
        this.storageService = new StorageService(this.cacheDirectory);
        this.storageService.initSync();
        this.platform.log.debug('cache directory', this.cacheDirectory);
        // set the AVR accessory information
        this.accessory
            .getService(this.platform.Service.AccessoryInformation)
            .setCharacteristic(this.platform.Characteristic.Manufacturer, 'Yamaha')
            .setCharacteristic(this.platform.Characteristic.Model, this.accessory.context.device.modelName)
            .setCharacteristic(this.platform.Characteristic.SerialNumber, this.accessory.context.device.systemId)
            .setCharacteristic(this.platform.Characteristic.FirmwareRevision, `${this.accessory.context.device.firmwareVersion}`);
        this.service = this.accessory.addService(this.platform.Service.Television);
        this.baseApiUrl = this.accessory.context.device.baseApiUrl;
        this.init();
        // regularly ping the AVR to keep power/input state syncronised
        setInterval(this.updateAVRState.bind(this), 5000);
    }
    init() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                yield this.createTVService();
                yield this.createTVSpeakerService();
                yield this.createInputSourceServices();
            }
            catch (err) {
                this.platform.log.error(err);
            }
        });
    }
    createTVService() {
        return __awaiter(this, void 0, void 0, function* () {
            // Set Television Service Name & Discovery Mode
            this.service
                .setCharacteristic(this.platform.Characteristic.ConfiguredName, this.accessory.context.device.displayName)
                .setCharacteristic(this.platform.Characteristic.SleepDiscoveryMode, this.platform.Characteristic.SleepDiscoveryMode.ALWAYS_DISCOVERABLE);
            // Power State Get/Set
            this.service
                .getCharacteristic(this.platform.Characteristic.Active)
                .onSet(this.setPowerState.bind(this))
                .onGet(this.getPowerState.bind(this));
            // Input Source Get/Set
            this.service
                .getCharacteristic(this.platform.Characteristic.ActiveIdentifier)
                .onSet(this.setInputState.bind(this))
                .onGet(this.getInputState.bind(this));
            // Remote Key Set
            this.service.getCharacteristic(this.platform.Characteristic.RemoteKey).onSet(this.setRemoteKey.bind(this));
            return;
        });
    }
    createTVSpeakerService() {
        return __awaiter(this, void 0, void 0, function* () {
            const speakerService = this.accessory.addService(this.platform.Service.TelevisionSpeaker);
            speakerService
                .setCharacteristic(this.platform.Characteristic.Active, this.platform.Characteristic.Active.ACTIVE)
                .setCharacteristic(this.platform.Characteristic.VolumeControlType, this.platform.Characteristic.VolumeControlType.ABSOLUTE);
            // handle volume control
            speakerService.getCharacteristic(this.platform.Characteristic.VolumeSelector).onSet(this.setVolume.bind(this));
            return;
        });
    }
    createInputSourceServices() {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.updateInputSources();
            return new Promise((resolve, reject) => {
                this.state.inputs.forEach((input, i) => __awaiter(this, void 0, void 0, function* () {
                    const cachedService = yield this.storageService.getItem(input.id);
                    try {
                        const inputService = this.accessory.addService(this.platform.Service.InputSource, this.platform.api.hap.uuid.generate(input.id), input.text);
                        inputService
                            .setCharacteristic(this.platform.Characteristic.Identifier, i)
                            .setCharacteristic(this.platform.Characteristic.Name, input.text)
                            .setCharacteristic(this.platform.Characteristic.ConfiguredName, (cachedService === null || cachedService === void 0 ? void 0 : cachedService.ConfiguredName) || input.text)
                            .setCharacteristic(this.platform.Characteristic.IsConfigured, this.platform.Characteristic.IsConfigured.CONFIGURED)
                            .setCharacteristic(this.platform.Characteristic.CurrentVisibilityState, this.platform.Characteristic.CurrentVisibilityState.SHOWN)
                            .setCharacteristic(this.platform.Characteristic.InputSourceType, this.platform.Characteristic.InputSourceType.APPLICATION)
                            .setCharacteristic(this.platform.Characteristic.InputDeviceType, this.platform.Characteristic.InputDeviceType.TV);
                        // Update input name cache
                        inputService
                            .getCharacteristic(this.platform.Characteristic.ConfiguredName)
                            .onGet(() => __awaiter(this, void 0, void 0, function* () {
                            const cachedServiceGet = yield this.storageService.getItem(input.id);
                            return (cachedServiceGet === null || cachedServiceGet === void 0 ? void 0 : cachedServiceGet.ConfiguredName) || input.text;
                        }))
                            .onSet((name) => {
                            const currentConfiguredName = inputService.getCharacteristic(this.platform.Characteristic.ConfiguredName).value;
                            if (name === currentConfiguredName) {
                                return;
                            }
                            this.platform.log.debug(`Set input (${input.id}) name to ${name} `);
                            const configuredName = name || input.text;
                            inputService.updateCharacteristic(this.platform.Characteristic.ConfiguredName, configuredName);
                            this.storageService.setItemSync(input.id, {
                                ConfiguredName: configuredName,
                                CurrentVisibilityState: inputService.getCharacteristic(this.platform.Characteristic.CurrentVisibilityState).value,
                            });
                        });
                        // Update input visibility cache
                        inputService
                            .getCharacteristic(this.platform.Characteristic.TargetVisibilityState)
                            .onGet(() => __awaiter(this, void 0, void 0, function* () {
                            const cachedServiceGet = yield this.storageService.getItem(input.id);
                            return (cachedServiceGet === null || cachedServiceGet === void 0 ? void 0 : cachedServiceGet.CurrentVisibilityState) || 0;
                        }))
                            .onSet((targetVisibilityState) => {
                            const currentVisbility = inputService.getCharacteristic(this.platform.Characteristic.CurrentVisibilityState).value;
                            if (targetVisibilityState === currentVisbility) {
                                return;
                            }
                            const isHidden = targetVisibilityState === this.platform.Characteristic.TargetVisibilityState.HIDDEN;
                            this.platform.log.debug(`Set input (${input.id}) visibility state to ${isHidden ? 'HIDDEN' : 'SHOWN'} `);
                            inputService.updateCharacteristic(this.platform.Characteristic.CurrentVisibilityState, targetVisibilityState);
                            this.storageService.setItemSync(input.id, {
                                ConfiguredName: inputService.getCharacteristic(this.platform.Characteristic.ConfiguredName).value || input.text,
                                CurrentVisibilityState: targetVisibilityState,
                            });
                        });
                        inputService
                            .getCharacteristic(this.platform.Characteristic.Name)
                            .onGet(() => input.text);
                        if (cachedService) {
                            if (this.platform.Characteristic.CurrentVisibilityState.SHOWN !== cachedService.CurrentVisibilityState) {
                                this.platform.log.debug(`Restoring input ${input.id} visibility state from cache`);
                                inputService.setCharacteristic(this.platform.Characteristic.CurrentVisibilityState, cachedService.CurrentVisibilityState);
                            }
                            if (input.text !== cachedService.ConfiguredName && cachedService.ConfiguredName !== '') {
                                this.platform.log.debug(`Restoring input ${input.id} configured name from cache`);
                                inputService.setCharacteristic(this.platform.Characteristic.ConfiguredName, cachedService.ConfiguredName);
                            }
                        }
                        this.service.addLinkedService(inputService);
                        this.inputServices.push(inputService);
                        try {
                            // Cache Data
                            const name = inputService.getCharacteristic(this.platform.Characteristic.ConfiguredName).value || input.text;
                            const visibility = inputService.getCharacteristic(this.platform.Characteristic.CurrentVisibilityState).value;
                            if ((cachedService === null || cachedService === void 0 ? void 0 : cachedService.ConfiguredName) === name && cachedService.CurrentVisibilityState === visibility) {
                                resolve();
                                return;
                            }
                            this.platform.log.debug(`Cache input (${input.id}). Name: "${name}", Visibility: "${visibility ? 'HIDDEN' : 'SHOWN'}" `);
                            this.storageService.setItemSync(input.id, {
                                ConfiguredName: name,
                                CurrentVisibilityState: visibility,
                            });
                            if (this.inputServices.length === this.state.inputs.length) {
                                resolve();
                            }
                        }
                        catch (err) {
                            reject(`
              Could not write to cache.
              Please check your Homebridge instance has permission to write to
              "${this.cacheDirectory}"
              or set a different cache directory using the "cacheDirectory" config property.
            `);
                        }
                    }
                    catch (err) {
                        this.platform.log.error(`
            Failed to add input service ${input.id}:
            ${err}
          `);
                    }
                }));
            });
        });
    }
    updateInputSources() {
        var _a;
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const featuresResponse = yield fetch(`${this.baseApiUrl}/system/getFeatures`);
                const features = (yield featuresResponse.json());
                const zoneInputs = (_a = features.zone.find((zone) => zone.id === this.zone)) === null || _a === void 0 ? void 0 : _a.input_list;
                if (!zoneInputs) {
                    throw new Error();
                }
                const getNameTextResponse = yield fetch(`${this.baseApiUrl}/system/getNameText`);
                const nameText = (yield getNameTextResponse.json());
                this.state.inputs = nameText.input_list.filter((input) => zoneInputs.includes(input.id));
            }
            catch (_b) {
                this.platform.log.error(`
      Failed to get available inputs from ${this.platform.config.name}.
      Please verify the AVR is connected and accessible at ${this.platform.config.ip}
    `);
            }
        });
    }
    updateAVRState() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
                if (!zoneStatus) {
                    throw new Error();
                }
                this.platform.log.debug(`AVR PING`, { power: zoneStatus.power, input: zoneStatus.input });
                this.service.updateCharacteristic(this.platform.Characteristic.Active, zoneStatus.power === 'on');
                this.service.updateCharacteristic(this.platform.Characteristic.ActiveIdentifier, this.state.inputs.findIndex((input) => input.id === zoneStatus.input));
                if (this.state.connectionError) {
                    this.state.connectionError = false;
                    this.platform.log.info(`Communication with Yamaha AVR at ${this.platform.config.ip} restored`);
                }
            }
            catch (error) {
                if (this.state.connectionError) {
                    return;
                }
                this.state.connectionError = true;
                this.platform.log.error(`
        Cannot communicate with Yamaha AVR at ${this.platform.config.ip}.
        Connection will be restored automatically when the AVR begins responding.
      `);
            }
        });
    }
    getPowerState() {
        return __awaiter(this, void 0, void 0, function* () {
            const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
            if (!zoneStatus) {
                return false;
            }
            return zoneStatus.power === 'on';
        });
    }
    setPowerState(state) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                let setPowerResponse;
                if (state) {
                    setPowerResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/setPower?power=on`);
                }
                else {
                    setPowerResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/setPower?power=standby`);
                }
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
    setRemoteKey(remoteKey) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const sendRemoteCode = (remoteKey) => __awaiter(this, void 0, void 0, function* () {
                    const sendIrCodeResponse = yield fetch(`${this.baseApiUrl}/system/sendIrCode?code=${remoteKey}`);
                    const responseJson = (yield sendIrCodeResponse.json());
                    if (responseJson.response_code !== 0) {
                        throw new Error('Failed to send ir code');
                    }
                });
                const controlCursor = (cursor) => __awaiter(this, void 0, void 0, function* () {
                    const controlCursorResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/controlCursor?cursor=${cursor}`);
                    const responseJson = (yield controlCursorResponse.json());
                    if (responseJson.response_code !== 0) {
                        throw new Error('Failed to control cursor');
                    }
                });
                switch (remoteKey) {
                    case this.platform.Characteristic.RemoteKey.REWIND:
                        this.platform.log.info('set Remote Key Pressed: REWIND');
                        sendRemoteCode(MainZoneRemoteCode.SEARCH_BACK);
                        break;
                    case this.platform.Characteristic.RemoteKey.FAST_FORWARD:
                        this.platform.log.info('set Remote Key Pressed: FAST_FORWARD');
                        sendRemoteCode(MainZoneRemoteCode.SEARCH_FWD);
                        break;
                    case this.platform.Characteristic.RemoteKey.NEXT_TRACK:
                        this.platform.log.info('set Remote Key Pressed: NEXT_TRACK');
                        sendRemoteCode(MainZoneRemoteCode.SKIP_FWD);
                        break;
                    case this.platform.Characteristic.RemoteKey.PREVIOUS_TRACK:
                        this.platform.log.info('set Remote Key Pressed: PREVIOUS_TRACK');
                        sendRemoteCode(MainZoneRemoteCode.SKIP_BACK);
                        break;
                    case this.platform.Characteristic.RemoteKey.ARROW_UP:
                        this.platform.log.info('set Remote Key Pressed: ARROW_UP');
                        controlCursor('up');
                        break;
                    case this.platform.Characteristic.RemoteKey.ARROW_DOWN:
                        this.platform.log.info('set Remote Key Pressed: ARROW_DOWN');
                        controlCursor('down');
                        break;
                    case this.platform.Characteristic.RemoteKey.ARROW_LEFT:
                        this.platform.log.info('set Remote Key Pressed: ARROW_LEFT');
                        controlCursor('left');
                        break;
                    case this.platform.Characteristic.RemoteKey.ARROW_RIGHT:
                        this.platform.log.info('set Remote Key Pressed: ARROW_RIGHT');
                        controlCursor('right');
                        break;
                    case this.platform.Characteristic.RemoteKey.SELECT:
                        this.platform.log.info('set Remote Key Pressed: SELECT');
                        controlCursor('select');
                        break;
                    case this.platform.Characteristic.RemoteKey.BACK:
                        this.platform.log.info('set Remote Key Pressed: BACK');
                        controlCursor('return');
                        break;
                    case this.platform.Characteristic.RemoteKey.EXIT:
                        this.platform.log.info('set Remote Key Pressed: EXIT');
                        sendRemoteCode(MainZoneRemoteCode.TOP_MENU);
                        break;
                    case this.platform.Characteristic.RemoteKey.PLAY_PAUSE:
                        this.platform.log.info('set Remote Key Pressed: PLAY_PAUSE');
                        if (this.state.isPlaying) {
                            sendRemoteCode(MainZoneRemoteCode.PAUSE);
                        }
                        else {
                            sendRemoteCode(MainZoneRemoteCode.PLAY);
                        }
                        this.state.isPlaying = !this.state.isPlaying;
                        break;
                    case this.platform.Characteristic.RemoteKey.INFORMATION:
                        this.platform.log.info('set Remote Key Pressed: INFORMATION');
                        // We'll use the info button to flick through inputs
                        sendRemoteCode(MainZoneRemoteCode.INPUT_FWD);
                        break;
                    default:
                        this.platform.log.info('unhandled Remote Key Pressed');
                        break;
                }
            }
            catch (error) {
                this.platform.log.error(error.message);
            }
        });
    }
    setVolume(direction) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const zoneStatusResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/getStatus`);
                const zoneStatus = (yield zoneStatusResponse.json());
                if (zoneStatus.response_code !== 0) {
                    throw new Error('Failed to set zone volume');
                }
                const currentVolume = zoneStatus.volume;
                const volumeStep = 5;
                let setVolumeResponse;
                if (direction === 0) {
                    this.platform.log.info('Volume Up', currentVolume + volumeStep);
                    setVolumeResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/setVolume?power=${currentVolume + volumeStep}`);
                }
                else {
                    this.platform.log.info('Volume Down', currentVolume - volumeStep);
                    setVolumeResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/setVolume?power=${currentVolume - volumeStep}`);
                }
                const responseJson = (yield setVolumeResponse.json());
                if (responseJson.response_code !== 0) {
                    throw new Error('Failed to set zone volume');
                }
            }
            catch (error) {
                this.platform.log.error(error.message);
            }
        });
    }
    getInputState() {
        return __awaiter(this, void 0, void 0, function* () {
            const zoneStatus = yield getZoneStatus(this.platform, this.accessory, this.zone);
            if (!zoneStatus) {
                return 0;
            }
            this.platform.log.info(`Current ${this.zone} input: ${zoneStatus.input}`);
            return this.state.inputs.findIndex((input) => input.id === zoneStatus.input);
        });
    }
    setInputState(inputIndex) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                if (typeof inputIndex !== 'number') {
                    return;
                }
                const setInputResponse = yield fetch(`${this.baseApiUrl}/${this.zone}/setInput?input=${this.state.inputs[inputIndex].id}`);
                const responseJson = (yield setInputResponse.json());
                if (responseJson.response_code !== 0) {
                    throw new Error('Failed to set zone input');
                }
                this.platform.log.info(`Set input: ${this.state.inputs[inputIndex].id}`);
            }
            catch (error) {
                this.platform.log.error(error.message);
            }
        });
    }
}