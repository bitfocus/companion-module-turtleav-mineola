import type { AxiosResponse } from 'axios'
import { Mineola } from '../mineola.js'

/**
 * Captured from a TAV-MINEOLA22XLR (firmware V1.10.10, MCU V2.0.0) on 2026-09-18, over HTTP on a dev bench.
 * Device state as taken: powered off, input 1 renamed "Ch 1a" with +2.8dB gain, input 2 at +7.9dB and sensitivity
 * 5, output 1 at level 0 with 31ms delay, output 2 at level 4, preset 1 renamed "Hello" and no presets stored.
 *
 * Each builder returns a fresh copy, since Mineola mutates its state in place.
 */

type Payload = Record<string, unknown>

export const response = (data: object): AxiosResponse => ({ data }) as AxiosResponse

export const inputStatus2x2 = (): Payload => ({
	power: 0,
	input_gain: [2.8, 7.9],
	input_mute: [0, 0],
	input_sensitivity: [0, 5],
	input_phantom_power: [0, 0],
	input_name: ['Ch 1a', 'XLR IN 2'],
	comhead: 'get_input_status',
})

export const outputStatus2x2 = (): Payload => ({
	power: 0,
	output_master_vol_value: 50,
	output_master_vol_mute: 0,
	master_out_member: [0, 0],
	output_gain: [0, 0],
	output_volume_mute: [0, 0],
	output_audio_delay: [31, 0],
	output_name: ['XLR OUT 1', 'XLR OUT 2'],
	select_level: [0, 4],
	comhead: 'get_output_status',
})

export const presetStatus = (): Payload => ({
	power: 0,
	valid: [0, 0, 0, 0, 0],
	name: ['Hello', 'Preset 2', 'Preset 3', 'Preset 4', 'Preset 5'],
	o_master_vol_value: 50,
	o_master_vol_mute: 0,
	comhead: 'get_preset_status',
})

export const informationStatus2x2 = (): Payload => ({
	power: 0,
	model_name: 'TAV-MINEOLA22XLR',
	version: 'V1.10.10',
	mcu_version: 'V2.0.0',
	depsdk: 'V1.3.3.5_20250807',
	ip_hostname: 'TAV-MINEOLA22XLR',
	mac_address: '00:1C:D5:0C:09:0A',
	secondary_mac_address: 'c8:a3:62:61:e8:4d',
	ip_address: '169.254.208.57',
	subnet_mask: '255.255.0.0',
	gateway: '169.254.0.1',
	static_ip_address: '192.168.0.200',
	static_subnet_mask: '255.255.255.0',
	static_gateway: '192.168.0.1',
	secondary_ip_address: '',
	secondary_subnet_mask: '',
	secondary_gateway: '',
	secondary_static_ip_address: '192.168.1.200',
	secondary_static_subnet_mask: '255.255.255.0',
	secondary_static_gateway: '192.168.1.1',
	def_hostname: 'TAV-MINEOLA22XLR',
	output_master_vol_value: 50,
	output_master_vol_mute: 0,
	comhead: 'get_information_status',
	result: 1,
})

export function createMineola2x2(isVerbose = () => false, onError: (err: unknown) => void = () => {}): Mineola {
	return Mineola.createMineola(
		{
			info: response(informationStatus2x2()),
			inputs: response(inputStatus2x2()),
			outputs: response(outputStatus2x2()),
			presets: response(presetStatus()),
		},
		isVerbose,
		onError,
	)
}

/**
 * Captured from a TAV-JEF (firmware V1.10.04, MCU V2.0.0) on 2026-12-20, over HTTP and the websocket on a dev bench.
 * Device state as taken: powered on, no signal, input 1 "MIC IN 1" at -44.4dB with sensitivity 0 and phantom power
 * off, PEQ, compressor and expander all switched off, and no presets stored.
 */

export const informationStatusJef = (): Payload => ({
	power: 1,
	model_name: 'TAV-JEF',
	version: 'V1.10.04',
	mcu_version: 'V2.0.0',
	depsdk: 'V1.3.3.5_20260115',
	ip_hostname: 'TAV-JEF-011E7',
	mac_address: '18:66:96:10:11:E7',
	secondary_mac_address: '18:66:96:10:13:13',
	ip_address: '169.254.103.55',
	subnet_mask: '255.255.0.0',
	gateway: '169.254.0.1',
	static_ip_address: '192.168.0.200',
	static_subnet_mask: '255.255.0.0',
	static_gateway: '192.168.0.1',
	secondary_ip_address: '',
	secondary_subnet_mask: '',
	secondary_gateway: '',
	secondary_static_ip_address: '192.168.1.200',
	secondary_static_subnet_mask: '255.255.0.0',
	secondary_static_gateway: '192.168.1.1',
	def_hostname: 'TAV-JEF',
	comhead: 'get_information_status',
	result: 1,
})

export const inputStatusJef = (): Payload => ({
	power: 1,
	input_gain: [-44.4],
	input_mute: [0],
	input_peq: [0],
	input_expand: [0],
	input_sensitivity: [0],
	input_phantom_power: [0],
	input_name: ['MIC IN 1'],
	comhead: 'get_input_status',
})

export const presetStatusJef = (): Payload => ({
	power: 1,
	valid: [0, 0, 0, 0, 0, 0, 0, 0],
	name: ['Preset 1', 'Preset 2', 'Preset 3', 'Preset 4', 'Preset 5', 'Preset 6', 'Preset 7', 'Preset 8'],
	comhead: 'get_preset_status',
})

/** The JEF's reply to get_output_status, get_peq_status, set_power and set_master_mute, with the comhead sent */
export const unsupportedJef = (comhead: string): Payload => ({
	comhead,
	error: 'unsupported command',
	result: 'fail',
})

/**
 * Every kind of message the JEF pushed on its websocket: all but get_level at connect, get_level about 5 times a
 * second, and get_comp and get_exp only after a set_comp / set_exp (sent with the values already set). Payloads
 * already above are not repeated.
 */
export const webSocketMessagesJef = (): Payload[] => [
	informationStatusJef(),
	{
		power: 1,
		auto_standby_time: 10,
		macaddress: '18:66:96:10:11:E7',
		standby_mode: 0,
		comhead: 'get_system_status',
	},
	presetStatusJef(),
	inputStatusJef(),
	{
		power: 1,
		chn: 0,
		input_status: 0,
		custom: [
			{ id: 0, frequency: 30, gain: -9.9, type: 'PARAMETRIC', quality: 1.41, bypass: 1 },
			{ id: 1, frequency: 55, gain: 9.3, type: 'PARAMETRIC', quality: 1.41, bypass: 1 },
			{ id: 2, frequency: 228, gain: 9.1, type: 'PARAMETRIC', quality: 1.41, bypass: 1 },
			{ id: 3, frequency: 416, gain: -8.3, type: 'PARAMETRIC', quality: 1.41, bypass: 1 },
			{ id: 4, frequency: 1194, gain: 6.3, type: 'PARAMETRIC', quality: 1.41, bypass: 1 },
			{ id: 5, frequency: 3839, gain: -6.6, type: 'PARAMETRIC', quality: 1.41, bypass: 1 },
			{ id: 6, frequency: 7843, gain: 1, type: 'PARAMETRIC', quality: 1.41, bypass: 1 },
			{ id: 7, frequency: 14818, gain: -2, type: 'PARAMETRIC', quality: 1.41, bypass: 1 },
		],
		comhead: 'get_input_peq',
	},
	{
		power: 1,
		ip_mode: 1,
		tcpip_port: 8000,
		telnet_port: 23,
		ip_address: '169.254.103.55',
		subnet_mask: '255.255.0.0',
		dnsserver: '',
		gateway: '169.254.0.1',
		static_ip_address: '192.168.0.200',
		static_subnet_mask: '255.255.0.0',
		static_gateway: '192.168.0.1',
		secondary_ip_mode: 1,
		secondary_ip_address: '',
		secondary_subnet_mask: '',
		secondary_gateway: '',
		secondary_static_ip_address: '192.168.1.200',
		secondary_static_subnet_mask: '255.255.0.0',
		secondary_static_gateway: '192.168.1.1',
		macaddress: '18:66:96:10:11:E7',
		domain_name: 'TAV-JEF-011E7',
		comhead: 'get_network',
		result: 1,
	},
	{ power: 1, comhead: 'get_dsp_status' },
	{ input_level: [-84], exp_gr: [0], com_gr: [0], com_output: [-84], comhead: 'get_level' },
	{ comhead: 'get_comp', chn: 0, status: 0, threshold: 0, ratio: 1, attack: 10, release: 100, result: 1 },
	{ comhead: 'get_exp', chn: 0, gr: 0, status: 0, threshold: 0, hold_time: 0, decay: 10, ratio: 1, result: 1 },
]

export function createJef(isVerbose = () => false, onError: (err: unknown) => void = () => {}): Mineola {
	return Mineola.createMineola(
		{
			info: response(informationStatusJef()),
			inputs: response(inputStatusJef()),
			presets: response(presetStatusJef()),
		},
		isVerbose,
		onError,
	)
}
