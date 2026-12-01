import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from './Components/header/header';
import { Footer } from './Components/footer/footer';
import { AvisosBanner } from './Components/avisos-banner/avisos-banner';
import { AvisoMatch } from './Components/aviso-match/aviso-match';

@Component({
  imports: [RouterOutlet, Header, Footer, AvisosBanner, AvisoMatch],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('WatWay-Front');
}
