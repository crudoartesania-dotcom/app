import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-vendedor-conversaciones',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './vendedor-conversaciones.component.html',
  styleUrls: ['./vendedor-conversaciones.component.css']
})
export class VendedorConversacionesComponent implements OnInit {
  conversaciones: any[] = [];
  conversacionSeleccionada: any = null;
  nuevoMensaje = '';
  loading = false;
  enviandoMensaje = false;
  message = '';

  constructor(private http: HttpClient, private router: Router) {}

  ngOnInit(): void {
    const user = localStorage.getItem('currentUser');
    if (!user) {
      alert('Debes iniciar sesión como vendedor');
      this.router.navigate(['/']);
      return;
    }

    const currentUser = JSON.parse(user);
    if (currentUser.rol !== 'vendedor') {
      alert('Acceso denegado. Solo vendedores.');
      this.router.navigate(['/']);
      return;
    }

    this.fetchConversaciones();
  }

  fetchConversaciones(): void {
    this.loading = true;
    this.http.get('http://localhost:3001/api/conversaciones/mis-conversaciones').subscribe({
      next: (res: any) => {
        this.loading = false;
        if (res.success) {
          this.conversaciones = res.conversaciones || [];
        } else {
          this.message = res.message || 'No hay conversaciones';
        }
      },
      error: (err) => {
        this.loading = false;
        this.message = err.error?.message || 'Error conectando al servidor';
      }
    });
  }

  seleccionarConversacion(conversacion: any): void {
    this.conversacionSeleccionada = conversacion;
    this.nuevoMensaje = '';
  }

  enviarMensaje(): void {
    if (!this.nuevoMensaje.trim() || !this.conversacionSeleccionada) return;

    this.enviandoMensaje = true;
    const payload = {
      idCita: this.conversacionSeleccionada.idCita || null,
      mensaje: this.nuevoMensaje,
      idReceptor: this.conversacionSeleccionada.idReceptor,
      tipo: 'texto'
    };

    this.http.post('http://localhost:3001/api/conversaciones', payload).subscribe({
      next: (res: any) => {
        this.enviandoMensaje = false;
        if (res.success) {
          this.nuevoMensaje = '';
          this.fetchConversaciones();
          if (this.conversacionSeleccionada) {
            this.seleccionarConversacion(this.conversacionSeleccionada);
          }
        }
      },
      error: (err) => {
        this.enviandoMensaje = false;
        console.error('Error enviando mensaje:', err);
      }
    });
  }

  obtenerNombreContacto(conversacion: any): string {
    const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
    if (conversacion.idEmisor === user.dni) {
      return `${conversacion.receptor?.nombre || ''} ${conversacion.receptor?.apellido || ''}`.trim();
    } else {
      return `${conversacion.emisor?.nombre || ''} ${conversacion.emisor?.apellido || ''}`.trim();
    }
  }

  formatearFecha(fecha: string): string {
    return new Date(fecha).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
