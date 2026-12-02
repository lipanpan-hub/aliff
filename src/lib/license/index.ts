// license 模块统一导出入口(Barrel)
export {LicenseGuard, LicenseNotActivatedError} from './license-guard.js'
export {LicenseManager} from './license-manager.js'
export type {LicenseActivateResult, LicenseStatus} from './license-manager.js'
export {ACTIVATE_MESSAGES, ACTIVATION_GUIDE, buildNotActivatedNotice, expiredReason, LICENSE_REASONS} from './license-messages.js'
export {canonicalizeLicensePayload, normalizeMachineCode} from './license-payload.js'
export type {LicenseFile, LicensePayload} from './license-payload.js'
export {getMachineCode} from './machine-fingerprint.js'
export {LICENSE_PUBLIC_KEY_PEM} from './public-key.js'
