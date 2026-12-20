import type ModuleInstance from './main.js'
import { getInputActions, type ActionSchemaInput } from './actions/input.js'
import { getOutputActions, type ActionSchemaOutput } from './actions/output.js'
import { getOutputMasterActions, type ActionSchemaOutputMaster } from './actions/outputMaster.js'
import { getPresetActions, type ActionSchemaPreset } from './actions/preset.js'
import { getSystemActions, type ActionSchemaSystem } from './actions/system.js'

export { ActionIdInput } from './actions/input.js'
export { ActionIdOutput } from './actions/output.js'
export { ActionIdOutputMaster } from './actions/outputMaster.js'
export { ActionIdPreset } from './actions/preset.js'
export { ActionIdSystem } from './actions/system.js'

export type ActionSchema = ActionSchemaInput &
	ActionSchemaOutput &
	ActionSchemaOutputMaster &
	ActionSchemaPreset &
	ActionSchemaSystem

/** Any action's id */
export type ActionId = keyof ActionSchema

export function UpdateActions(self: ModuleInstance): void {
	self.setActionDefinitions({
		...getSystemActions(self),
		...getOutputMasterActions(self),
		...getOutputActions(self),
		...getInputActions(self),
		...getPresetActions(self),
	})
}
