import { Signal, WritableSignal, computed, signal } from '@angular/core';

export class SignalStore<T> {
	private readonly _state: WritableSignal<T>;

	constructor(initialState: T) {
		this._state = signal<T>(initialState);
	}

	/**
	 * Retorna el estado global en modo solo lectura
	 * para evitar malas practicas.
	 */
	get state(): Signal<T> {
		return this._state.asReadonly();
	}
	/**
	 * Retorna un valor reactivo para una propiedad del estado,
	 * normalmente usado cuando solo necesitas una porcion especifica
	 * del estado.
	 * @param key - nombre de la propiedad a obtener
	 */
	public select<K extends keyof T>(key: K): Signal<T[K]> {
		return computed(() => this._state()[key]);
	}

	/**
	 * Usado para setear un nuevo valor a una propiedad
	 * especifica dentro del estado.
	 * @param key - nombre de la propiedad que sera seteada
	 * @param data - payload para el nuevo estado de la propiedad
	 */
	protected set<K extends keyof T>(key: K, data: T[K]): void {
		this._state.update(currentValue => ({ ...currentValue, [key]: data }));
	}

	/**
	 * Usado para setear un nuevo valor a una propiedad en base al valor actual
	 * de la propiedad en el estado
	 * @param key - nombre de la propiedad que sera seteada
	 * @param cb - callback que recibe el valor actual de la propiedad
	 */
	protected setWithCurrentValue<K extends keyof T>(key: K, cb: (currentValue: T[K]) => T[K]): void {
		this._state.update(currentValue => {
			const newValue = cb(currentValue[key]);
			return { ...currentValue, [key]: newValue };
		});
	}

	/**
	 * Setea multiples valores dentro del store, usado para
	 * cuando necesites actualizar mas de 1 valor dentro del objeto.
	 * @param partialState - estado parcial que incluye la nueva data a setear
	 */
	protected setState(partialState: Partial<T>): void {
		this._state.update(currentValue => ({
			...currentValue,
			...partialState,
		}));
	}
}
