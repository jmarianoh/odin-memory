import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { TAccount, TAccountRequestBody } from '@interfaces/accounts.interface';
import { TInitialFilters } from '@interfaces/initial-filters.interface';
import { IResponse } from '@interfaces/response.interface';
import { HttpHandlerService } from '@services/commons/http-handler.service';
import { ENDPOINTS } from '@utils/constants';
import { Observable, map } from 'rxjs';

@Injectable()
export class ExampleBffService {
	private _httpHandlerService: HttpHandlerService = inject(HttpHandlerService);
	/**
	 * The function `getFilters` sends a POST request to the `getFiltersUrl` endpoint and returns an
	 * Observable of type `FiltersResponse`.
	 * @returns The method is returning an Observable of type FiltersResponse.
	 */
	public getFilters(): Observable<TInitialFilters> {
		const url = `${environment.hostBff}/${ENDPOINTS.getFilters}`;
		return this._httpHandlerService.get('filtros', url).pipe(map((data: IResponse<TInitialFilters>) => data.payload as TInitialFilters));
	}

	public getAccounts(body: TAccountRequestBody): Observable<TAccount[]> {
		const url = `${environment.hostBff}/${ENDPOINTS.accounts}`;
		return this._httpHandlerService.post('cuentas', url, body).pipe(map((data: IResponse<TAccount[]>) => data.payload as TAccount[]));
	}
}
