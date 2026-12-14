import { Stubby, StubbyData } from 'stubby';
import { STUBBY_SERVER_PORT } from '@utils/constants';
import { INITIAL_FILTERS_ENDPOINT_STUB } from '@mocks/get-filters.mock';
import { ACCOUNTS_ENDPOINT_STUB } from '@mocks/accounts.mock';

const STUB_ENDPOINTS: StubbyData[] = [INITIAL_FILTERS_ENDPOINT_STUB, ACCOUNTS_ENDPOINT_STUB];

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
