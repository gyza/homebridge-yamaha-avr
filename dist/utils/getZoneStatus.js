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
export const getZoneStatus = (platform, accessory, zone) => __awaiter(void 0, void 0, void 0, function* () {
    const zoneStatusResponse = yield fetch(`${accessory.context.device.baseApiUrl}/${zone}/getStatus`);
    const zoneStatus = (yield zoneStatusResponse.json());
    if (zoneStatus.response_code !== 0) {
        platform.log.error('Failed to fetch zone status');
    }
    return zoneStatus;
});