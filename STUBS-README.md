
# Guía de desarrollo con mocks dinámicos (Stubby)


La siguiente guía explica la manera de usar la aplicación Angular en conjunto con un servidor local de Stubby para simular un backend local y dinámico que permite avanzar en el desarrollo sin necesitar un BFF publicado.

## Librerías y referencias

Las dependencias principales de esta solución son:
- [stubby4node](https://www.npmjs.com/package/stubby) para simular endpoints REST.
- [Faker.js](https://fakerjs.dev/) para generar datos de prueba de manera sencilla y dinámica en los mocks.


## Cómo definir un endpoint mock dinámico

Para definir un endpoint mock dinámico, supongamos que la información del endpoint es la siguiente:

  ```typescript
  // Endpoint: GET /bff/productos

  interface TProducto {
    id: number;
    nombre: string;
    precio: number;
    descripcion: string;
    disponible: boolean;
  }
  ```

1. Crea un archivo de mocks para el nuevo endpoint en la carpeta **_src/app/mocks_**

2. Crea una rutina para popular objetos de tipo **_TProducto_** dentro de un arreglo dinámico con faker

  ```typescript
  function generateMocks(count: number): TProducto[] {
    return Array.from({ length: count }, () => ({
      id: faker.string.uuid(),
      nombre: faker.finance.accountName(),
      descripcion: faker.finance.accountNumber(10),
      precio: Number(faker.finance.amount({ min: 1000, max: 10000, dec: 2 })),
      disponible: faker.date.recent().toISOString(),
    }));
  }
  ```

3. Crea una definición de la respuesta de backend usando los datos generados. En este caso, el parámetro **_count_** de **_generateMocks_** define la cantidad de objetos generados automáticamente.

```typescript
  const MOCKS_QUANTITY = 9;

  const RESPONSE_MOCK: IResponse<TProducto[]> = {
    codigo: 200,
    mensaje: '[MOCKS] datos obtenidos correctamente',
    resultado: EBackendResponseType.Success,
    codigoOperacion: 'AA.BB.CC',
    mensajeNegocio: '',
    payload: generateMocks(MOCKS_QUANTITY),
  };
```

4. Si se requiere incluir un mock con datos específicos escritos manualmente (sin que sean datos aleatorios), se puede definir otra constante con los datos específicos a incluir en la respuesta:

```typescript
  const MOCKS_QUANTITY = 9;
  ...

  const PRODUCTS_MOCKS_FIXED: TProducto[] = [
    {
      id: 'mock-fixed-id',
      nombre: 'T-Virus',
      descripcion: 'Tyrant virus version 1.0.0',
      precio: 9123456,
      disponible: true,
    }
  ]

  const PRODUCT_MOCKS: TProducto[] = [...PRODUCTS_MOCKS_FIXED, ...generateMocks(MOCKS_QUANTITY)];

  const RESPONSE_MOCK: IResponse<TProducto[]> = {
    codigo: 200,
    mensaje: '[MOCKS] datos obtenidos correctamente',
    resultado: EBackendResponseType.Success,
    codigoOperacion: 'AA.BB.CC',
    mensajeNegocio: '',
    payload: PRODUCT_MOCKS,
  };
```

5. Definir el endpoint Stubby

```typescript
  // src/app/utils/constants.ts

  const ENDPOINTS: Endpoints = {
    getProducts: `${BFF_URL}/productos`,
  };
```

```typescript
  import { ENDPOINTS } from '@utils/constants';
  
  export const PRODUCTS_ENDPOINT_STUB: StubbyData = {
    request: {
      url: `^/${ENDPOINTS.products}$`,
      method: 'GET',
    },
    response: {
      status: 200,
      latency: 800,
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(RESPONSE_MOCK),
    },
  };
```

6. Importar e incluir el nuevo endpoint en la definición del servidor local Stubby

```typescript
  // stubs/stubby-main.ts
  ...

  const STUB_ENDPOINTS: StubbyData[] = [PRODUCTS_ENDPOINT_STUB];

  const stubby = new Stubby();
  const port = STUBBY_SERVER_PORT;
  stubby.start(
    {
      stubs: port,
      location: 'localhost',
      quiet: false,
      data: STUB_ENDPOINTS,
    },
    () => {
      console.log(`Stubby mock server running at http://localhost:${port}`);
    }
  );
```


## Correr la aplicación


### Con servidor Stubby

```bash
npm run dev:stubby
```


### Correr solo el servicio de Stubby

```bash
npm run server:stubby
```

## Notas finales

- El servicio de Stubby corre con [nodemon](https://www.npmjs.com/package/nodemon), por lo tanto, cualquier cambio sobre los archivos dentro de la carpeta **_src/app/mocks_** generara un reinicio del servidor para reflejar los cambios automaticamente (sin necesidad de reiniciar la aplicacion angular)

- en la carpeta **_src/app/mocks_** existen dos ejemplos de endpoints y sus mocks definidos para referencia. Hay que tener en cuenta que se deben definir los metodos dentro de un servicio http dedicado de la aplicación. En este caso los llamados a las api de esta plantilla estan el el archivo **_src/app/services/example-bff.service.ts_**

- Se puede jugar con los parametros de la respuesta http de Stubby. Por ejemplo se puede asignar el valor de **_response.status** a 500 para simular un error en la respuesta.

```typescript
  export const ENDPOINT_STUB: StubbyData = {
    request: {
      url: `^/${ENDPOINTS.products}$`,
      method: 'GET',
    },
    response: {
      status: 500, // <-- simular una respuesta de error
      latency: 800,
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(RESPONSE_MOCK),
    },
  };
```

- Estas y otras configuraciones de respuesta pueden consultarse en la documentacion oficial de [stubby4node](https://www.npmjs.com/package/stubby).

- Por su parte [Faker.js](https://fakerjs.dev/) permite tambien en su documentacion hacer mocks de diferentes tipos de datos, espeficicamente en su pagina de [referencia de API](https://fakerjs.dev/api/).

- Por ejemplo una funcion faker util es **_arrayElement_**, la cual permite devolver aleatoriamente un valor de una lista proporcionada. Util para casos donde nuestras respuestas aleatorias tienen valores muy especificos:

```typescript
faker.helpers.arrayElement(['Annette', 'William', 'Sherry']) // 'Sherry'
```

