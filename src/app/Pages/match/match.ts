import { Component, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { MatchService } from '../../Servicios/match-service';
import { MatchAvisos } from '../../Servicios/match-avisos';
import { BotonDenunciar } from '../../Components/boton-denunciar/boton-denunciar';
import { ChatService } from '../../Servicios/chat-service';
import { UsuarioMatch } from '../../Models/usuario-match';

@Component({
  selector: 'app-match',
  imports: [RouterLink, BotonDenunciar],
  styleUrl: './match.css',
  templateUrl: './match.html',
})
export class Match implements OnInit {
  private matchService = inject(MatchService);
  private avisos = inject(MatchAvisos);
  // Cantidad de matches nuevos (número en la pestaña "Mis matches")
  cantidadNuevos = this.avisos.cantidad;
  // Ids de los matches que eran nuevos al abrir "Mis matches" (llevan la etiqueta "Nuevo")
  idsNuevos = signal<number[]>([]);
  private chatService = inject(ChatService);

  vista = signal<'descubrir' | 'matches'>('descubrir');
  candidato = signal<UsuarioMatch | null>(null);
  matches = signal<UsuarioMatch[]>([]);
  cargando = signal(false);
  sinCandidatos = signal(false);
  hayMatch = signal(false);
  error = signal('');
  // Id del match al que se le pide confirmación para eliminar
  confirmandoId = signal<number | null>(null);
  eliminando = signal(false);
  // Mensaje después de denunciar un perfil
  aviso = signal('');
  // usuarioId -> cantidad de mensajes sin leer de ese match
  noLeidos = signal<Record<number, number>>({});

  ngOnInit() {
    this.cargarCandidato();
  }

  cargarCandidato() {
    this.cargando.set(true);
    this.error.set('');
    this.sinCandidatos.set(false);

    this.matchService.getCandidato().subscribe({
      next: c => {
        this.cargando.set(false);
        // Si el back responde algo que no es un usuario (por ejemplo un texto), se trata como "sin candidatos"
        if (c && typeof c === 'object' && 'id' in c && typeof c.nombre === 'string') {
          this.candidato.set(c);
        } else {
          this.candidato.set(null);
          this.sinCandidatos.set(true);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.candidato.set(null);
        this.cargando.set(false);
        // ⚠️ Depende de cómo responda tu GlobalExceptionHandler
        if (err.status === 404) {
          this.sinCandidatos.set(true);
        } else {
          this.error.set('No se pudo cargar el candidato');
        }
      },
    });
  }

  like() {
    this.evaluar(true);
  }

  dislike() {
    this.evaluar(false);
  }

  private evaluar(esLike: boolean) {
    const c = this.candidato();
    if (!c || this.cargando()) return;

    this.cargando.set(true);
    this.hayMatch.set(false);

    const peticion = esLike
      ? this.matchService.like(c.id)
      : this.matchService.dislike(c.id);

    peticion.subscribe({
      next: respuesta => {
        this.hayMatch.set(respuesta.includes('match'));
        this.cargarCandidato();
      },
      error: () => {
        this.error.set('No se pudo registrar tu elección');
        this.cargando.set(false);
      },
    });
  }

  verMatches() {
    this.vista.set('matches');
    this.matchService.getMatches().subscribe({
      next: lista => {
        this.matches.set(lista);
        // Los nuevos se marcan con "Nuevo" y quedan vistos: el número del header vuelve a 0
        const nuevos = this.avisos.nuevos().map(m => m.id);
        this.idsNuevos.set(nuevos);
        if (nuevos.length) this.avisos.marcarTodosVistos();
      },
      error: () => this.error.set('No se pudieron cargar tus matches'),
    });
    this.cargarNoLeidos();
  }

  cargarNoLeidos() {
    this.chatService.getNoLeidos().subscribe({
      next: lista => {
        const mapa: Record<number, number> = {};
        lista.forEach(n => (mapa[n.usuarioId] = n.cantidad));
        this.noLeidos.set(mapa);
      },
      // Si falla, la lista de matches se muestra igual, sin los números
      error: () => this.noLeidos.set({}),
    });
  }

  pedirConfirmacion(id: number) {
    this.confirmandoId.set(id);
  }

  cancelarEliminar() {
    this.confirmandoId.set(null);
  }

  eliminarMatch(m: UsuarioMatch) {
    this.eliminando.set(true);
    this.error.set('');

    this.matchService.eliminarMatch(m.id).subscribe({
      next: () => {
        this.matches.update(lista => lista.filter(x => x.id !== m.id));
        this.confirmandoId.set(null);
        this.eliminando.set(false);
      },
      error: () => {
        this.error.set('No se pudo eliminar el match');
        this.confirmandoId.set(null);
        this.eliminando.set(false);
      },
    });
  }

  // Al denunciar un perfil el back lo oculta para mí: paso al siguiente candidato
  perfilDenunciado() {
    this.aviso.set('Denunciaste el perfil: ya no te va a aparecer. El equipo lo va a revisar.');
    setTimeout(() => {
      this.aviso.set('');
      this.cargarCandidato();
    }, 1500);
  }

  // Si denuncio a un match, desaparece de mi lista (el back deshizo el match)
  matchDenunciado(m: UsuarioMatch) {
    this.aviso.set(`Denunciaste a ${m.nombre}: ya no está en tus matches.`);
    setTimeout(() => {
      this.matches.update(lista => lista.filter(x => x.id !== m.id));
      this.aviso.set('');
    }, 1500);
  }

  verDescubrir() {
    this.vista.set('descubrir');
    this.hayMatch.set(false);
    this.cargarCandidato();
  }
}