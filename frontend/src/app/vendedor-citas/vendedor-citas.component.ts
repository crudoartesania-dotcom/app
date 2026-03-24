import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-vendedor-citas',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './vendedor-citas.component.html',
  styleUrls: ['./vendedor-citas.component.css']
})
export class VendedorCitasComponent implements OnInit {
  citas: any[] = [];
  loading = false;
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

    this.fetchCitas();
  }

  fetchCitas(): void {
    this.loading = true;
    this.http.get('http://localhost:3001/api/citas/vendedor-citas').subscribe({
      next: (res: any) => {
        this.loading = false;
        if (res.success) {
          this.citas = res.citas;
        } else {
          this.message = res.message || 'No hay citas asignadas';
        }
      },
      error: (err) => {
        this.loading = false;
        this.message = err.error?.message || 'Error conectando al servidor';
      }
    });
  }

  mapEstado(e: string): string {
    if (!e) return '';
    if (e === 'pendiente') return 'Pendiente';
    if (e === 'confirmada') return 'Confirmada';
    if (e === 'cancelada') return 'Cancelada';
    if (e === 'finalizada') return 'Finalizada';
    return e;
  }
}
