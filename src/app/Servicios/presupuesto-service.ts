import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Presupuesto } from '../Models/presupuesto';

@Injectable({ providedIn: 'root' })
export class PresupuestoService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8080/presupuesto';

  // GET /presupuesto -> el mío, o los valores de base si nunca lo guardé
  obtener(): Observable<Presupuesto> {
    return this.http.get<Presupuesto>(this.apiUrl);
  }

  // PUT /presupuesto -> crea o reemplaza el mío
  guardar(presupuesto: Pick<Presupuesto, 'limites' | 'metaAhorro'>): Observable<Presupuesto> {
    return this.http.put<Presupuesto>(this.apiUrl, presupuesto);
  }
}
