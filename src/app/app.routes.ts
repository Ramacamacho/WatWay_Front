import { Routes } from '@angular/router';
import { Home } from './Pages/home/home';
import { AboutUs } from './Pages/about-us/about-us';
import { LoginForm } from './Pages/login-form/login-form';
import { CrearCuentaForm } from './Pages/crear-cuenta-form/crear-cuenta-form';
import { ChecklistForm } from './SecondPages/checklist-form/checklist-form';
import { Match } from './Pages/match/match';
import { authGuard } from './Servicios/auth-guard';
import { Chat } from './Pages/chat/chat';
import { Admin } from './Pages/admin/admin';
import { adminGuard } from './Servicios/admin-guard';
import { Perfilpage } from './Pages/perfilpage/perfilpage';
import { SistGastos } from './SecondPages/sist-gastos/sist-gastos';
import { Foro } from './Pages/foro/foro';
import { ForoTema } from './Pages/foro-tema/foro-tema';
import { Terminos } from './Pages/terminos/terminos';
import { RecuperarPassword } from './Pages/recuperar-password/recuperar-password';
import { RestablecerPassword } from './Pages/restablecer-password/restablecer-password';
export const routes: Routes = [
  { path: '', component: Home },
  { path: 'sobrenosotros', component: AboutUs },
  { path: 'terminos', component: Terminos },
  { path: 'login', component: LoginForm },
  { path: 'crearcuenta', component: CrearCuentaForm },
  { path: 'recuperar-password', component: RecuperarPassword },
  { path: 'restablecer-password', component: RestablecerPassword },
  { path: 'checklist', component: ChecklistForm, canActivate: [authGuard] },
  { path: 'match', component: Match, canActivate: [authGuard] },
  { path: 'chat/:usuarioId', component: Chat, canActivate: [authGuard] },
  { path: 'admin', component: Admin, canActivate: [adminGuard] },
  { path: 'perfil', component: Perfilpage, canActivate: [authGuard] },
   { path: 'perfil/editar', component: Perfilpage, canActivate: [authGuard], data: { editar: true } },
  { path: 'finanzas', component: SistGastos, canActivate: [authGuard] },
  { path: 'foro', component: Foro, canActivate: [authGuard] },
  { path: 'foro/tema/:id', component: ForoTema, canActivate: [authGuard] },
  { path: '**', redirectTo: '' },
];