import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { VendedoresService, Vendedor } from '../services/vendedores.service';
import { SucursalesService, Sucursal } from '../services/sucursales.service';

@Component({
  selector: 'app-administrar-vendedores',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterModule],
  templateUrl: './administrar-vendedores.component.html',
  styleUrls: ['./administrar-vendedores.component.css']
})
export class AdministrarVendedoresComponent implements OnInit {
  vendedores: Vendedor[] = [];
  sucursales: Sucursal[] = [];

  loading = false;
  error = '';
  message = '';
  messageType: 'success' | 'error' = 'success';

  form: FormGroup;
  editingId: number | null = null;

  currentUser: any = null;
  isAdmin = false;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private vendedoresService: VendedoresService,
    private sucursalesService: SucursalesService,
    private router: Router
  ) {
    this.form = this.fb.group({
      dni: ['', [Validators.required, Validators.minLength(7)]],
      nombre: ['', Validators.required],
      apellido: ['', Validators.required],
      telefono: ['', Validators.required],
      password: ['', [Validators.required, Validators.minLength(6)]],
      idSucursal: ['', Validators.required],
      activo: [true]
    });
  }

  ngOnInit(): void {
    this.checkAdmin();
    this.loadSucursales();
    this.loadVendedores();
  }

  private checkAdmin(): void {
    const stored = localStorage.getItem('currentUser');
    if (!stored) {
      this.router.navigate(['/']);
      return;
    }
    this.currentUser = JSON.parse(stored);
    if (this.currentUser.rol !== 'admin') {
      this.router.navigate(['/']);
      return;
    }
    this.isAdmin = true;
  }

  loadSucursales(): void {
    this.sucursalesService.getSucursalesTodas().subscribe({
      next: (res) => {
        if (res.success) {
          this.sucursales = res.sucursales;
        }
      },
      error: () => {
        this.error = 'No se pudieron cargar sucursales.';
      }
    });
  }

  loadVendedores(): void {
    this.loading = true;
    this.error = '';
    this.vendedoresService.getAll().subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) {
          this.vendedores = res.vendedores;
        } else {
          this.error = 'No se pudieron cargar vendedores.';
        }
      },
      error: (err) => {
        this.loading = false;
        this.error = err.error?.message || 'Error del servidor';
      }
    });
  }

  submit(): void {
    if (!this.form.valid) {
      this.form.markAllAsTouched();
      return;
    }

    const data = this.form.value;

    if (this.editingId) {
      this.vendedoresService.update(this.editingId, { idSucursal: data.idSucursal, activo: data.activo }).subscribe({
        next: (res) => {
          if (res.success) {
            this.message = res.message;
            this.messageType = 'success';
            this.resetForm();
            this.loadVendedores();
          } else {
            this.error = res.message;
            this.messageType = 'error';
          }
        },
        error: (err) => {
          this.error = err.error?.message || 'Error al actualizar vendedor';
          this.messageType = 'error';
        }
      });
    } else {
      const userPayload = {
        dni: data.dni,
        nombre: data.nombre,
        apellido: data.apellido,
        telefono: data.telefono,
        password: data.password,
        rol: 'vendedor'
      };

      this.http.post('http://localhost:3001/api/auth/register', userPayload).subscribe({
        next: (resp: any) => {
          if (!resp.success) {
            this.error = resp.message || 'No se pudo crear el usuario vendedor';
            this.messageType = 'error';
            return;
          }

          // Crea la entidad en la tabla vendedores con la sucursal seleccionada
          this.vendedoresService.create(data.dni, data.idSucursal).subscribe({
            next: (res) => {
              if (res.success) {
                this.message = res.message;
                this.messageType = 'success';
                this.resetForm();
                this.loadVendedores();
              } else {
                this.error = res.message;
                this.messageType = 'error';
              }
            },
            error: (err) => {
              this.error = err.error?.message || 'Error creando vendedor';
              this.messageType = 'error';
            }
          });
        },
        error: (err: any) => {
          if (err && err.error && err.error.message) {
            this.error = err.error.message;
          } else {
            this.error = 'Error creando usuario vendedor';
          }
          this.messageType = 'error';
        }
      });
    }
  }

  editar(v: Vendedor): void {
    this.editingId = v.id;
    this.form.patchValue({
      dni: v.dni,
      idSucursal: v.idSucursal,
      activo: v.activo
    });
  }

  eliminar(v: Vendedor): void {
    if (!confirm(`Eliminar vendedor ${v.usuario.nombre} ${v.usuario.apellido}?`)) {
      return;
    }
    this.vendedoresService.delete(v.id).subscribe({
      next: (res) => {
        if (res.success) {
          this.message = res.message;
          this.messageType = 'success';
          this.loadVendedores();
        } else {
          this.error = res.message;
          this.messageType = 'error';
        }
      },
      error: (err) => {
        this.error = err.error?.message || 'Error eliminando vendedor';
        this.messageType = 'error';
      }
    });
  }

  resetForm(): void {
    this.form.reset({ dni: '', idSucursal: '', activo: true });
    this.editingId = null;
    this.error = '';
    this.message = '';
  }
}
