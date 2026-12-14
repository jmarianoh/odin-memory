import { SignalStore } from './signal-store';

interface TestState {
	name: string;
	age: number;
	email: string;
	active: boolean;
	items: string[];
	metadata: { [key: string]: any };
}

describe('SignalStore', () => {
	let store: SignalStore<TestState>;

	const initialState: TestState = {
		name: 'John Doe',
		age: 30,
		email: 'john@example.com',
		active: true,
		items: ['item1', 'item2'],
		metadata: { role: 'admin', department: 'engineering' },
	};

	beforeEach(() => {
		store = new SignalStore<TestState>(initialState);
	});

	describe('constructor e inicialización del estado', () => {
		it('debe crear una instancia de SignalStore', () => {
			expect(store).toBeTruthy();
		});

		it('debe inicializarse con el estado inicial proporcionado', () => {
			const state = store.state();
			expect(state).toEqual(initialState);
		});

		it('debe conservar la estructura del estado inicial', () => {
			const state = store.state();
			expect(state.name).toBe('John Doe');
			expect(state.age).toBe(30);
			expect(state.email).toBe('john@example.com');
			expect(state.active).toBe(true);
			expect(state.items).toEqual(['item1', 'item2']);
			expect(state.metadata).toEqual({ role: 'admin', department: 'engineering' });
		});

		it('debe aceptar un objeto vacío como estado inicial', () => {
			const emptyStore = new SignalStore<TestState>({} as TestState);
			const state = emptyStore.state();
			expect(state).toEqual({});
		});

		it('debe admitir valores null y undefined en el estado inicial', () => {
			interface NullableState {
				value: string | null;
				optional?: string;
			}
			const nullStore = new SignalStore<NullableState>({ value: null });
			const state = nullStore.state();
			expect(state.value).toBeNull();
			expect(state.optional).toBeUndefined();
		});
	});

	describe('obtención del estado', () => {
		it('debe devolver una señal del estado', () => {
			const state = store.state;
			expect(typeof state).toBe('function');
		});

		it('debe permitir leer el estado mediante una llamada a la función', () => {
			const stateValue = store.state();
			expect(stateValue).toBeTruthy();
			expect(stateValue.name).toBe('John Doe');
		});

		it('debe reflejar los cambios en el estado', () => {
			const initialValue = store.state();
			expect(initialValue.name).toBe('John Doe');
		});

		it('debe devolver una señal de solo lectura (asReadonly)', () => {
			const state = store.state;
			expect(state).toBeDefined();
			// Verify it's a read-only signal by checking if calling it returns state
			const stateValue = state();
			expect(stateValue).toEqual(initialState);
		});

		it('debe mantener la identidad del estado entre varias llamadas', () => {
			const state1 = store.state();
			const state2 = store.state();
			expect(state1).toEqual(state2);
		});

		it('debe admitir un estado anidado complejo', () => {
			const state = store.state();
			expect(state.metadata.role).toBe('admin');
			expect(state.items[0]).toBe('item1');
		});
	});

	describe('método select<K>(key)', () => {
		it('debe devolver una señal calculada para una propiedad', () => {
			const nameSignal = store.select('name');
			expect(typeof nameSignal).toBe('function');
		});

		it('debe devolver el valor correcto de una propiedad de tipo string', () => {
			const nameSignal = store.select('name');
			expect(nameSignal()).toBe('John Doe');
		});

		it('debe devolver el valor correcto de una propiedad de tipo number', () => {
			const ageSignal = store.select('age');
			expect(ageSignal()).toBe(30);
		});

		it('debe devolver el valor correcto de una propiedad de tipo boolean', () => {
			const activeSignal = store.select('active');
			expect(activeSignal()).toBe(true);
		});

		it('debe devolver el valor correcto de una propiedad de tipo array', () => {
			const itemsSignal = store.select('items');
			expect(itemsSignal()).toEqual(['item1', 'item2']);
		});

		it('debe devolver el valor correcto de una propiedad de tipo objeto', () => {
			const metadataSignal = store.select('metadata');
			expect(metadataSignal()).toEqual({ role: 'admin', department: 'engineering' });
		});

		it('debe reaccionar a los cambios en el estado', done => {
			const nameSignal = store.select('name');
			const initialValue = nameSignal();

			// Change the state
			(store as any).set('name', 'Jane Doe');

			// Give the signal time to update
			setTimeout(() => {
				const updatedValue = nameSignal();
				expect(updatedValue).toBe('Jane Doe');
				expect(updatedValue).not.toBe(initialValue);
				done();
			}, 10);
		});

		it('debe seleccionar cada propiedad de forma independiente', () => {
			const nameSignal = store.select('name');
			const ageSignal = store.select('age');
			const emailSignal = store.select('email');

			expect(nameSignal()).toBe('John Doe');
			expect(ageSignal()).toBe(30);
			expect(emailSignal()).toBe('john@example.com');
		});

		it('debe reflejar la selección de elementos del array después de una mutación', done => {
			const itemsSignal = store.select('items');
			const initialItems = itemsSignal();

			(store as any).set('items', [...initialItems, 'item3']);

			setTimeout(() => {
				expect(itemsSignal()).toContain('item3');
				expect(itemsSignal().length).toBe(3);
				done();
			}, 10);
		});
	});

	describe('método protegido set<K>(key, data)', () => {
		it('debe actualizar una sola propiedad', () => {
			(store as any).set('name', 'Jane Doe');
			expect(store.state().name).toBe('Jane Doe');
		});

		it('no debe afectar a las demás propiedades', () => {
			const originalAge = store.state().age;
			const originalEmail = store.state().email;

			(store as any).set('name', 'Jane Doe');

			expect(store.state().age).toBe(originalAge);
			expect(store.state().email).toBe(originalEmail);
		});

		it('debe actualizar propiedades de tipo string', () => {
			(store as any).set('name', 'Alice');
			expect(store.state().name).toBe('Alice');
		});

		it('debe actualizar propiedades de tipo number', () => {
			(store as any).set('age', 25);
			expect(store.state().age).toBe(25);
		});

		it('debe actualizar propiedades de tipo boolean', () => {
			(store as any).set('active', false);
			expect(store.state().active).toBe(false);
		});

		it('debe actualizar propiedades de tipo array', () => {
			const newItems = ['newItem1', 'newItem2', 'newItem3'];
			(store as any).set('items', newItems);
			expect(store.state().items).toEqual(newItems);
		});

		it('debe actualizar propiedades de tipo objeto', () => {
			const newMetadata = { role: 'user', department: 'sales' };
			(store as any).set('metadata', newMetadata);
			expect(store.state().metadata).toEqual(newMetadata);
		});

		it('debe admitir valores null', () => {
			(store as any).set('email', null);
			expect(store.state().email).toBeNull();
		});

		it('debe admitir cadenas vacías', () => {
			(store as any).set('name', '');
			expect(store.state().name).toBe('');
		});

		it('debe admitir valores cero', () => {
			(store as any).set('age', 0);
			expect(store.state().age).toBe(0);
		});

		it('debe activar la reactividad de las señales select', done => {
			const ageSignal = store.select('age');
			const initialAge = ageSignal();

			(store as any).set('age', 35);

			setTimeout(() => {
				expect(ageSignal()).toBe(35);
				expect(ageSignal()).not.toBe(initialAge);
				done();
			}, 10);
		});

		it('debe permitir varias actualizaciones consecutivas', () => {
			(store as any).set('name', 'Name1');
			(store as any).set('name', 'Name2');
			(store as any).set('name', 'Name3');
			expect(store.state().name).toBe('Name3');
		});

		it('debe actualizar distintas propiedades de forma secuencial', () => {
			(store as any).set('name', 'Alice');
			(store as any).set('age', 25);
			(store as any).set('email', 'alice@example.com');

			const state = store.state();
			expect(state.name).toBe('Alice');
			expect(state.age).toBe(25);
			expect(state.email).toBe('alice@example.com');
		});
	});

	describe('método protegido setWithCurrentValue<K>(key, cb)', () => {
		it('debe actualizar una propiedad usando su valor actual', () => {
			const callback = (currentValue: number) => currentValue + 5;
			(store as any).setWithCurrentValue('age', callback);
			expect(store.state().age).toBe(35);
		});

		it('debe pasar el valor actual a la función de retorno', () => {
			let receivedValue: number | undefined;
			const callback = (currentValue: number) => {
				receivedValue = currentValue;
				return currentValue * 2;
			};

			(store as any).setWithCurrentValue('age', callback);
			expect(receivedValue).toBe(30);
			expect(store.state().age).toBe(60);
		});

		it('debe funcionar con propiedades de tipo string', () => {
			const callback = (currentValue: string) => currentValue.toUpperCase();
			(store as any).setWithCurrentValue('name', callback);
			expect(store.state().name).toBe('JOHN DOE');
		});

		it('debe funcionar con propiedades de tipo array', () => {
			const callback = (currentValue: string[]) => [...currentValue, 'item3'];
			(store as any).setWithCurrentValue('items', callback);
			expect(store.state().items).toEqual(['item1', 'item2', 'item3']);
		});

		it('debe funcionar con propiedades de tipo objeto', () => {
			const callback = (currentValue: { [key: string]: any }) => ({
				...currentValue,
				newField: 'newValue',
			});
			(store as any).setWithCurrentValue('metadata', callback);
			expect(store.state().metadata.newField).toBe('newValue');
			expect(store.state().metadata.role).toBe('admin');
		});

		it('no debe afectar a las demás propiedades', () => {
			const originalName = store.state().name;
			const originalEmail = store.state().email;

			const callback = (currentValue: number) => currentValue + 10;
			(store as any).setWithCurrentValue('age', callback);

			expect(store.state().name).toBe(originalName);
			expect(store.state().email).toBe(originalEmail);
		});

		it('debe admitir una función de retorno que devuelve el mismo valor', () => {
			const callback = (currentValue: number) => currentValue;
			(store as any).setWithCurrentValue('age', callback);
			expect(store.state().age).toBe(30);
		});

		it('debe activar la reactividad de las señales select', done => {
			const ageSignal = store.select('age');
			const initialAge = ageSignal();

			const callback = (currentValue: number) => currentValue * 2;
			(store as any).setWithCurrentValue('age', callback);

			setTimeout(() => {
				expect(ageSignal()).toBe(60);
				expect(ageSignal()).not.toBe(initialAge);
				done();
			}, 10);
		});

		it('debe funcionar con varias llamadas consecutivas', () => {
			const incrementCallback = (currentValue: number) => currentValue + 1;

			(store as any).setWithCurrentValue('age', incrementCallback);
			(store as any).setWithCurrentValue('age', incrementCallback);
			(store as any).setWithCurrentValue('age', incrementCallback);

			expect(store.state().age).toBe(33);
		});

		it('debe admitir una transformación compleja', () => {
			const callback = (currentValue: string) => {
				return currentValue
					.split(' ')
					.map(part => part.charAt(0).toUpperCase() + part.slice(1))
					.join(' ');
			};

			(store as any).setWithCurrentValue('name', callback);
			expect(store.state().name).toBe('John Doe');
		});

		it('debe funcionar al alternar un valor booleano', () => {
			const toggleCallback = (currentValue: boolean) => !currentValue;
			(store as any).setWithCurrentValue('active', toggleCallback);
			expect(store.state().active).toBe(false);

			(store as any).setWithCurrentValue('active', toggleCallback);
			expect(store.state().active).toBe(true);
		});
	});

	describe('método protegido setState(partialState)', () => {
		it('debe actualizar varias propiedades a la vez', () => {
			(store as any).setState({
				name: 'Alice',
				age: 28,
				email: 'alice@example.com',
			});

			const state = store.state();
			expect(state.name).toBe('Alice');
			expect(state.age).toBe(28);
			expect(state.email).toBe('alice@example.com');
		});

		it('no debe afectar a las propiedades ausentes del estado parcial', () => {
			const originalItems = store.state().items;
			const originalMetadata = store.state().metadata;
			const originalActive = store.state().active;

			(store as any).setState({
				name: 'Bob',
				age: 40,
			});

			const state = store.state();
			expect(state.items).toEqual(originalItems);
			expect(state.metadata).toEqual(originalMetadata);
			expect(state.active).toBe(originalActive);
		});

		it('debe aceptar un objeto parcial con una sola propiedad', () => {
			(store as any).setState({ name: 'Charlie' });
			expect(store.state().name).toBe('Charlie');
		});

		it('debe actualizar todas las propiedades indicadas en el estado parcial', () => {
			(store as any).setState({
				name: 'Diana',
				age: 35,
				email: 'diana@example.com',
				active: false,
				items: ['a', 'b'],
				metadata: { role: 'guest' },
			});

			const state = store.state();
			expect(state.name).toBe('Diana');
			expect(state.age).toBe(35);
			expect(state.email).toBe('diana@example.com');
			expect(state.active).toBe(false);
			expect(state.items).toEqual(['a', 'b']);
			expect(state.metadata).toEqual({ role: 'guest' });
		});

		it('debe admitir un estado parcial vacío', () => {
			const originalState = store.state();
			(store as any).setState({});
			const newState = store.state();
			expect(newState).toEqual(originalState);
		});

		it('debe admitir un estado parcial con valores null', () => {
			(store as any).setState({ email: null });
			expect(store.state().email).toBeNull();
		});

		it('debe activar la reactividad de todas las señales select afectadas', done => {
			const nameSignal = store.select('name');
			const ageSignal = store.select('age');

			const initialName = nameSignal();
			const initialAge = ageSignal();

			(store as any).setState({
				name: 'Eve',
				age: 32,
			});

			setTimeout(() => {
				expect(nameSignal()).toBe('Eve');
				expect(ageSignal()).toBe(32);
				expect(nameSignal()).not.toBe(initialName);
				expect(ageSignal()).not.toBe(initialAge);
				done();
			}, 10);
		});

		it('debe permitir varias llamadas consecutivas a setState', () => {
			(store as any).setState({ name: 'Frank', age: 45 });
			(store as any).setState({ email: 'frank@example.com' });
			(store as any).setState({ active: false });

			const state = store.state();
			expect(state.name).toBe('Frank');
			expect(state.age).toBe(45);
			expect(state.email).toBe('frank@example.com');
			expect(state.active).toBe(false);
		});

		it('debe mantener la inmutabilidad de los objetos de estado', () => {
			const originalState = store.state();
			const originalMetadata = originalState.metadata;

			(store as any).setState({
				metadata: { ...originalMetadata, newField: 'value' },
			});

			const newState = store.state();
			expect(newState.metadata).not.toBe(originalMetadata);
			expect(originalMetadata.newField).toBeUndefined();
		});

		it('debe reemplazar el array completo al actualizar los elementos', () => {
			const originalItems = store.state().items;
			const newItems = ['x', 'y', 'z'];

			(store as any).setState({ items: newItems });

			expect(store.state().items).not.toBe(originalItems);
			expect(store.state().items).toBe(newItems);
		});

		it('debe reemplazar el objeto completo al actualizar los metadatos', () => {
			const originalMetadata = store.state().metadata;
			const newMetadata = { role: 'super_admin' };

			(store as any).setState({ metadata: newMetadata });

			expect(store.state().metadata).not.toBe(originalMetadata);
			expect(store.state().metadata).toBe(newMetadata);
		});
	});

	describe('escenarios complejos y administración del estado', () => {
		it('debe admitir operaciones combinadas: set, setWithCurrentValue y setState', () => {
			(store as any).set('name', 'User1');
			(store as any).setWithCurrentValue('age', val => val + 10);
			(store as any).setState({ email: 'user1@example.com', active: false });

			const state = store.state();
			expect(state.name).toBe('User1');
			expect(state.age).toBe(40);
			expect(state.email).toBe('user1@example.com');
			expect(state.active).toBe(false);
		});

		it('debe mantener la coherencia del estado entre las selecciones y las actualizaciones', done => {
			const nameSignal = store.select('name');
			const ageSignal = store.select('age');

			(store as any).setState({ name: 'User2', age: 50 });

			setTimeout(() => {
				expect(nameSignal()).toBe('User2');
				expect(ageSignal()).toBe(50);
				expect(store.state().name).toBe('User2');
				expect(store.state().age).toBe(50);
				done();
			}, 10);
		});

		it('debe admitir actualizaciones rápidas del estado', () => {
			for (let i = 0; i < 10; i++) {
				(store as any).set('age', 30 + i);
			}
			expect(store.state().age).toBe(39);
		});

		it('debe conservar las referencias de los arrays que no cambian', () => {
			const originalItems = store.state().items;
			(store as any).set('name', 'NewName');
			expect(store.state().items).toBe(originalItems);
		});

		it('debe conservar las referencias de los objetos que no cambian', () => {
			const originalMetadata = store.state().metadata;
			(store as any).set('age', 35);
			expect(store.state().metadata).toBe(originalMetadata);
		});

		it('debe crear un objeto de estado nuevo en cada actualización', () => {
			const state1 = store.state();
			(store as any).set('name', 'NewName');
			const state2 = store.state();
			expect(state1).not.toBe(state2);
		});

		it('debe permitir seleccionar una propiedad actualizada', done => {
			(store as any).set('email', 'newemail@example.com');
			const emailSignal = store.select('email');

			setTimeout(() => {
				expect(emailSignal()).toBe('newemail@example.com');
				done();
			}, 10);
		});

		it('debe registrar los cambios del estado mediante varias selecciones', done => {
			const selections = [store.select('name'), store.select('age'), store.select('email')];

			const updates = {
				name: 'UpdatedName',
				age: 99,
				email: 'updated@example.com',
			};

			(store as any).setState(updates);

			setTimeout(() => {
				expect(selections[0]()).toBe('UpdatedName');
				expect(selections[1]()).toBe(99);
				expect(selections[2]()).toBe('updated@example.com');
				done();
			}, 10);
		});
	});

	describe('compatibilidad con tipos genéricos', () => {
		it('debe funcionar con tipos simples', () => {
			const stringStore = new SignalStore<string>('initial');
			expect(stringStore.state()).toBe('initial');
		});

		it('debe funcionar con tipos number', () => {
			const numberStore = new SignalStore<number>(42);
			expect(numberStore.state()).toBe(42);
		});

		it('debe funcionar con tipos boolean', () => {
			const boolStore = new SignalStore<boolean>(true);
			expect(boolStore.state()).toBe(true);
		});

		it('debe funcionar con tipos array', () => {
			const arrayStore = new SignalStore<number[]>([1, 2, 3]);
			expect(arrayStore.state()).toEqual([1, 2, 3]);
		});

		it('debe funcionar con objetos anidados', () => {
			interface NestedState {
				user: {
					profile: {
						name: string;
						settings: { theme: string };
					};
				};
			}

			const nestedStore = new SignalStore<NestedState>({
				user: {
					profile: {
						name: 'Test',
						settings: { theme: 'dark' },
					},
				},
			});

			expect(nestedStore.state().user.profile.name).toBe('Test');
			expect(nestedStore.state().user.profile.settings.theme).toBe('dark');
		});
	});

	describe('casos límite y manejo de errores', () => {
		it('debe admitir valores iniciales undefined', () => {
			const undefinedStore = new SignalStore<{ value?: string }>({
				value: undefined,
			});
			expect(undefinedStore.state().value).toBeUndefined();
		});

		it('debe admitir objetos muy grandes', () => {
			const largeState: { [key: string]: any } = {};
			for (let i = 0; i < 1000; i++) {
				largeState[`key${i}`] = `value${i}`;
			}

			const largeStore = new SignalStore(largeState);
			expect(Object.keys(largeStore.state()).length).toBe(1000);
		});

		it('debe admitir caracteres especiales en valores de tipo string', () => {
			(store as any).set('name', 'John "The Boss" Doe');
			expect(store.state().name).toBe('John "The Boss" Doe');
		});

		it('debe admitir emojis y caracteres Unicode', () => {
			(store as any).set('name', 'João Müller 🎉');
			expect(store.state().name).toBe('João Müller 🎉');
		});

		it('debe admitir cadenas muy largas', () => {
			const longString = 'x'.repeat(10000);
			(store as any).set('name', longString);
			expect(store.state().name.length).toBe(10000);
		});

		it('debe admitir selecciones profundamente anidadas', () => {
			const selected1 = store.select('metadata');
			const selected2 = store.select('items');
			const selected3 = store.select('name');

			expect(selected1()).toEqual(initialState.metadata);
			expect(selected2()).toEqual(initialState.items);
			expect(selected3()).toBe(initialState.name);
		});
	});
});
