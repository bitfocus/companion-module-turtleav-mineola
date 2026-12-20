import {
	createModuleLogger,
	type CompanionActionDefinition,
	type CompanionActionDefinitions,
	type CompanionActionSchemaWithoutResult,
	type CompanionOptionValues,
	type DropdownChoice,
} from '@companion-module/base'
import type ModuleInstance from '../main.js'
import { SetOrErrorResponseSchema } from '../schemas.js'
import { ChannelOption } from '../options.js'
import type { HttpMessage, SetMessage } from '../types.js'

/** Every category logs under the one name */
export const logger = createModuleLogger('Actions')

/** 0 = off / on (unmuted), 1 = on / muted, 2 = toggle */
export type ToggleState = 0 | 1 | 2

export type ChannelOptions = { channel: number }
export type ToggleOptions = { state: ToggleState }
export type NameOptions = ChannelOptions & { name: string }

function rangeLimitNumber(value: number, min = 0, max = 100): number {
	if (Number.isNaN(value)) throw new Error('Value is a NaN')
	return Math.max(min, Math.min(max, value))
}

function checkValidChannel(value: number, arraySize: number): void {
	if (Number.isNaN(value)) throw new Error(`Channel is a NaN`)
	if (value < 0) throw new Error(`Channel is negative: ${value}`)
	if (value >= arraySize) throw new Error(`Channel is out of range: ${value}`)
}

// Reusable option sets
export const STATE_CHOICES = [
	{ id: 0, label: 'Off' },
	{ id: 1, label: 'On' },
	{ id: 2, label: 'Toggle' },
] as const satisfies DropdownChoice<ToggleState>[]

export const MUTE_CHOICES = [
	{ id: 0, label: 'On' },
	{ id: 1, label: 'Muted' },
	{ id: 2, label: 'Toggle' },
] as const satisfies DropdownChoice<ToggleState>[]

/** Channel options are 1-based for the user, the device and the state arrays are 0-based. */
export function getChannelIndex(options: ChannelOptions, count: number): number {
	const index = Number(options.channel) - 1
	checkValidChannel(index, count)
	return index
}

export function getToggleState(requestedState: ToggleState, currentState: boolean): 0 | 1 {
	if (requestedState === 2) return currentState ? 0 : 1
	return requestedState
}

export function getRelativeValue(
	value: number,
	relative: boolean,
	currentValue: number,
	min: number,
	max: number,
	isFloat = false,
): number {
	let result = isFloat ? Number(value) : Math.trunc(Number(value))
	if (relative) result += currentValue
	return rangeLimitNumber(result, min, max)
}

export async function sendCommand(
	self: ModuleInstance,
	command: HttpMessage,
	signal: AbortSignal,
	onSuccess?: () => void,
): Promise<void> {
	const response = await self.httpPost(command, 1, signal)
	const msg = SetOrErrorResponseSchema.parse(response.data)
	if ('error' in msg) throw new Error(msg.error)
	// The device refuses a command with result 0 rather than an error payload
	if (msg.result === 0) throw new Error(`Device refused ${command.comhead}: ${JSON.stringify(command)}`)
	if (msg.result === 1 && msg.comhead === command.comhead && onSuccess) {
		onSuccess()
		return
	} else {
		logger.warn(`Unexpected response to ${command.comhead}: ${JSON.stringify(msg)}`)
	}
}

export function createNameAction(
	self: ModuleInstance,
	entityType: 'input' | 'output' | 'preset',
	comhead: SetMessage,
	count: number,
	// A getter, not the array: Mineola replaces its whole state object when changed data arrives, and definitions
	// are only built at connect, so a captured array would go stale
	getNames: () => readonly string[],
): CompanionActionDefinition<{ options: NameOptions }> {
	const label = entityType.charAt(0).toUpperCase() + entityType.slice(1)
	return {
		name: `${label} - Name`,
		options: [
			ChannelOption(getNames(), label),
			{
				type: 'textinput',
				id: 'name',
				label: 'Name',
				default: '',
				description: '32 Characters max',
				useVariables: true,
			},
		],
		callback: async (action, context) => {
			const index = getChannelIndex(action.options, count)
			const value = String(action.options.name).substring(0, 32)
			const command: HttpMessage = { comhead: comhead }
			command.name = value
			if (entityType === 'preset') {
				command.index = index
			} else {
				command.source = index
			}
			await sendCommand(self, command, context.signal, () => {
				switch (entityType) {
					case 'input':
					case 'output':
						self.mineola[`${entityType}Name`] = { source: index, name: value }
						break
					case 'preset':
						self.mineola[`${entityType}Name`] = { index: index, name: value }
				}
			})
		},
		learn: (action) => {
			const index = getChannelIndex(action.options, count)
			return { name: getNames()[index] }
		},
	}
}

/**
 * Sets every action of a category that wasn't defined to undefined, which Companion takes as not offered. Each
 * category defines only what the model has, and the definitions must have every key of the schema
 */
export function ensureAllActionKeys<
	TSchema extends Record<string, CompanionActionSchemaWithoutResult<CompanionOptionValues>>,
	TEnum extends Record<string, keyof TSchema & string>,
>(
	actions: Partial<CompanionActionDefinitions<TSchema>>,
	actionIds: TEnum,
): asserts actions is CompanionActionDefinitions<TSchema> {
	for (const key of Object.values(actionIds)) {
		if (!(key in actions)) (actions as Record<string, unknown>)[key] = undefined
	}
}
