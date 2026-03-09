import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DemandeService } from '../../services/demande-service';
import { of } from 'rxjs';
import { switchMap, finalize } from 'rxjs/operators';
import { NotificationService } from '../../../../services/notification.service';

@Component({
  selector: 'app-add-demande',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './add-demande.html',
  styleUrls: ['./add-demande.css']
})
export class AddDemande implements OnInit {

  demandeForm!: FormGroup;
  isSubmitting = false;
  applications: any[] = [];
  niveauxPriorite: any[] = [];
  selectedFileName: string | null = null;
  isDragOver = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private demandeService: DemandeService,
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef
  ) {}

   ngOnInit() {
    this.demandeForm = this.fb.group({
      objet: ['', Validators.required],
      description: ['', Validators.required],
      codenp: ['', Validators.required],
      codeapp: ['', Validators.required],
      codeDepartement: ['', Validators.required],
      codetype: ['', Validators.required],
      // file: ['', Validators.required],
    });
    this.listeApps();
    this.chargerNiveauPriorite();
  }
   chargerNiveauPriorite() {
    this.demandeService.listeNiveauPriorite().subscribe({
      next: (data: any) => {
        this.niveauxPriorite = data;
        console.log('Niveau de priorité :', data);    
      },
      error: (err: any) => {
        console.error('Erreur lors de la récupération du niveau de priorité :', err);
      }
    });
  }

   listeApps(){
      this.demandeService.listeAppp().subscribe({
        next: (data: any) => {
          this.applications = data;
          console.log('Applications :', data);    
        },
        error: (err: any) => {
          console.error('Erreur lors de la récupération des applications :', err);
        }
      }); 
    }
    onFileSelected($event: Event) {
      const input = $event.target as HTMLInputElement;
      const file = input.files && input.files.length > 0 ? input.files[0] : null;

      if (!file) {
        this.selectedFileName = null;
        this.demandeForm.patchValue({ file: null });
        return;
      }

      this.selectedFileName = file.name;
      this.demandeForm.patchValue({ file });
    }

    onDragOver(event: DragEvent) {
      event.preventDefault();
      this.isDragOver = true;
    }

    onDragLeave(event: DragEvent) {
      event.preventDefault();
      this.isDragOver = false;
    }

    onDrop(event: DragEvent) {
      event.preventDefault();
      this.isDragOver = false;

      const file = event.dataTransfer?.files?.[0] ?? null;
      if (!file) {
        this.selectedFileName = null;
        this.demandeForm.patchValue({ file: null });
        return;
      }

      this.selectedFileName = file.name;
      this.demandeForm.patchValue({ file });
    }
  onSubmit(): void {
    if (this.demandeForm.invalid || this.isSubmitting) {
      this.demandeForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    this.demandeForm.disable();

    const raw = this.demandeForm.getRawValue();
    const objet = (raw.objet ?? '').toString().trim();
    const description = (raw.description ?? '').toString().trim();
    const codenp = (raw.codenp ?? '').toString().trim();
    const codeapp = (raw.codeapp ?? '').toString().trim();
    const codeDepartement = (raw.codeDepartement ?? '').toString().trim();
    const codetype = (raw.codetype ?? '').toString().trim();
    // const file = this.demandeForm.get('file')?.value ?? raw.file;
    console.log('raw :::: ', raw);

    const formData = new FormData();
    formData.append('objet', objet);
    formData.append('description', description);
    formData.append('departement', codeDepartement);
    formData.append('typeDemande', codetype);
    // if (file instanceof File) {
    //   formData.append('file', file);
    // }
    console.log('formDATA :::: ', formData);
    
    this.demandeService
      .addDemande(raw, codenp, codeapp)
      .pipe(
        switchMap((created) => {
          // if (file instanceof File && created?.id) {
          //   return this.demandeService.addDocument(created.id, file);
          // }
          return of(created);
        }),
        finalize(() => {
          this.isSubmitting = false;
          this.demandeForm.enable();
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/demandes/mes-demandes']);
        },
        error: (err) => {
          const msg = err?.error?.message ?? err?.error?.detail ?? err?.message ?? 'Erreur lors de la création de la demande.';
          setTimeout(() => {
            this.notificationService.show(String(msg), 'error', 5000);
          }, 0);
        },
      });
  }

  onCancel(): void {
    this.router.navigate(['/demandes/mes-demandes']);
  }
}