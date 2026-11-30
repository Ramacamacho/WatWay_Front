import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Cotizacion, TipoDolar } from '../Models/cotizacion';

// La cotización la pide el back a DolarApi; el front solo habla con nuestro back.
@Injectable({ providedIn: 'root' })
export class CotizacionService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8080/cotizacion';

  // GET /cotizacion/{tipo}
  obtener(tipo: TipoDolar): Observable<Cotizacion> {
    return this.http.get<Cotizacion>(`${this.apiUrl}/${tipo}`);
  }
}
