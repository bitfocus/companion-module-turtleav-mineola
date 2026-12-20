import { describe, expect, it, vi } from 'vitest'
import type { WebSocket } from 'ws'
import { Mineola } from '../mineola.js'
import {
	createJef,
	createMineola2x2,
	informationStatus2x2,
	informationStatusJef,
	inputStatus2x2,
	inputStatusJef,
	outputStatus2x2,
	presetStatus,
	presetStatusJef,
	response,
	webSocketMessagesJef,
} from './fixtures.js'

/**
 * channelNames tells the module its channel dropdowns ("1: Kick") are out of date. It must fire for every way a
 * name can change — a poll, a websocket push, or the module's own rename action — and must not fire for other
 * state changes, which arrive every 250ms and would otherwise rebuild every definition constantly.
 */
describe('channelNames event', () => {
	it('fires when a polled input status renames a channel', () => {
		const mineola = createMineola2x2()
		const onNames = vi.fn()
		mineola.on('channelNames', onNames)

		mineola.inputs = response({ ...inputStatus2x2(), input_name: ['Kick', 'In 2'] })

		expect(onNames).toHaveBeenCalledTimes(1)
		expect(mineola.inputs.input_name).toEqual(['Kick', 'In 2'])
	})

	it('fires when a polled output status renames a channel', () => {
		const mineola = createMineola2x2()
		const onNames = vi.fn()
		mineola.on('channelNames', onNames)

		mineola.outputs = response({ ...outputStatus2x2(), output_name: ['Out 1', 'PA R'] })

		expect(onNames).toHaveBeenCalledTimes(1)
	})

	it('fires when a polled preset status renames a preset', () => {
		const mineola = createMineola2x2()
		const onNames = vi.fn()
		mineola.on('channelNames', onNames)

		mineola.presets = response({ ...presetStatus(), name: ['Show', 'Rehearsal', 'Service', '', ''] })

		expect(onNames).toHaveBeenCalledTimes(1)
	})

	it('fires when a websocket push renames a channel', () => {
		const mineola = createMineola2x2()
		const onNames = vi.fn()
		mineola.on('channelNames', onNames)

		mineola.WebSocketMessage = {
			data: JSON.stringify({ ...outputStatus2x2(), output_name: ['PA L', 'Out 2'] }),
		} as WebSocket.MessageEvent

		expect(onNames).toHaveBeenCalledTimes(1)
	})

	it('does not fire when other state changes but the names do not', () => {
		const mineola = createMineola2x2()
		const onNames = vi.fn()
		const onInputs = vi.fn()
		mineola.on('channelNames', onNames)
		mineola.on('inputs', onInputs)

		mineola.inputs = response({ ...inputStatus2x2(), input_gain: [3, 0] })
		mineola.inputs = response({ ...inputStatus2x2(), input_gain: [3, 0] })

		expect(onInputs).toHaveBeenCalledTimes(1)
		expect(onNames).not.toHaveBeenCalled()
	})

	it('fires for renames made by the module itself, and not for a no-op rename', () => {
		const mineola = createMineola2x2()
		const onNames = vi.fn()
		mineola.on('channelNames', onNames)

		mineola.inputName = { source: 0, name: 'Kick' }
		mineola.outputName = { source: 1, name: 'PA R' }
		mineola.presetName = { index: 2, name: 'Service' }
		mineola.inputName = { source: 0, name: 'Kick' }

		expect(onNames).toHaveBeenCalledTimes(3)
	})
})

const push = (mineola: Mineola, payload: object): void => {
	mineola.WebSocketMessage = { data: JSON.stringify(payload) } as WebSocket.MessageEvent
}

describe('JEF', () => {
	it('is built from its replies, without an output status', () => {
		const jef = createJef()

		expect(jef.model).toBe('TAV-JEF')
		expect(jef.inputCount).toBe(1)
		expect(jef.outputCount).toBe(0)
		expect(jef.presetCount).toBe(8)
		expect(jef.inputs.input_gain).toEqual([-44.4])
		expect(jef.power).toBe(true)
	})

	it('parses every message its websocket sent without reporting an error', () => {
		const onError = vi.fn()
		const jef = createJef(() => false, onError)

		for (const payload of webSocketMessagesJef()) push(jef, payload)

		expect(onError).not.toHaveBeenCalled()
		expect(jef.levelsInput).toEqual([-84])
		expect(jef.levelsOutput).toEqual([])
	})

	it('takes a websocket input change', () => {
		const jef = createJef()
		const onInputs = vi.fn()
		jef.on('inputs', onInputs)

		push(jef, { ...inputStatusJef(), input_gain: [-60], input_mute: [1] })

		expect(onInputs).toHaveBeenCalledTimes(1)
		expect(jef.inputs.input_gain).toEqual([-60])
		expect(jef.inputs.input_mute).toEqual([true])
	})

	it('reads power from its dsp status, which has no output master', () => {
		const jef = createJef()

		jef.dsp = response({ power: 0, comhead: 'get_dsp_status' })

		expect(jef.power).toBe(false)
	})

	it('reports a websocket message outside its schemas, such as a Mineola output status', () => {
		const onError = vi.fn()
		const jef = createJef(() => false, onError)

		push(jef, outputStatus2x2())

		expect(onError).toHaveBeenCalledTimes(1)
	})

	it('refuses output access, as it has no outputs', () => {
		const jef = createJef()

		expect(() => jef.outputs).toThrow('TAV-JEF has no outputs')
		expect(() => (jef.outputs = response(outputStatus2x2()))).toThrow('TAV-JEF has no outputs')
		expect(() => (jef.outputMute = { source: 0, mute: true })).toThrow('TAV-JEF has no outputs')
	})

	it('rejects input gain outside its -60 to 12 range', () => {
		const create = (gain: number) =>
			Mineola.createMineola(
				{
					info: response(informationStatusJef()),
					inputs: response({ ...inputStatusJef(), input_gain: [gain] }),
					presets: response(presetStatusJef()),
				},
				() => false,
				() => {},
			)

		expect(create(-60).inputs.input_gain).toEqual([-60])
		expect(create(12).inputs.input_gain).toEqual([12])
		expect(() => create(-60.1)).toThrow()
		expect(() => create(12.1)).toThrow()
	})
})

describe('model identification', () => {
	it('names a model the module does not support', () => {
		expect(() => Mineola.identify(response({ ...informationStatus2x2(), model_name: 'TAV-OTHER' }))).toThrow(
			'Unrecognised device model TAV-OTHER',
		)
	})

	it('parses each reply against the reported model, not any model', () => {
		// A 4x4's input status from a device reporting itself a 2x2. Before the model chose the schemas, any size passed
		const fourInputs = {
			...inputStatus2x2(),
			input_gain: [0, 0, 0, 0],
			input_mute: [0, 0, 0, 0],
			input_sensitivity: [0, 0, 0, 0],
			input_phantom_power: [0, 0, 0, 0],
			input_name: ['1', '2', '3', '4'],
		}
		const create = () =>
			Mineola.createMineola(
				{
					info: response(informationStatus2x2()),
					inputs: response(fourInputs),
					outputs: response(outputStatus2x2()),
					presets: response(presetStatus()),
				},
				() => false,
				() => {},
			)

		expect(create).toThrow()
	})

	it('needs the output status of a model with outputs', () => {
		const create = () =>
			Mineola.createMineola(
				{
					info: response(informationStatus2x2()),
					inputs: response(inputStatus2x2()),
					presets: response(presetStatus()),
				},
				() => false,
				() => {},
			)

		expect(create).toThrow('TAV-MINEOLA22XLR has outputs, but no output status was fetched')
	})
})
