import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { NotificationService } from '../../../../services/notification.service';
import { environment } from '../../../../../environments/environment';
import { DemandeService } from '../../services/demande-service';

@Component({
  selector: 'app-edit-demande',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './edit-demande.html',
  styleUrls: ['./edit-demande.css']  ,

})
  
export class EditDemande implements OnInit {
  demandeId!: number;
  demande: any = null;

  isLoading = true;
  isSaving = false;

  applications: any[] = [];
  niveauxPriorite: any[] = [];

  selectedFile?: File | null = null;
  selectedFileName: string | null = null;
  isDragOver = false;
  
  demandeForm!: FormGroup;



  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private demandeService: DemandeService,
    private notificationService: NotificationService
  ) {
    // IMPORTANT: ne pas initialiser via this.fb dans un champ de classe
    // sinon TS signale "used before initialization".
    this.demandeForm = this.fb.group({
      objet: ['', [Validators.required, Validators.minLength(3)]],
      description: ['', [Validators.required, Validators.minLength(10)]],
      codeapp: ['', Validators.required],
      codenp: ['', Validators.required],
      codeDepartement: ['', Validators.required],
      codetype: ['', Validators.required],
    });
  }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.demandeId = id;

    this.isLoading = true;

    forkJoin({
      demande: this.demandeService.getDemande(id).pipe(catchError(() => of(null))),
      applications: this.demandeService.listeAppp().pipe(catchError(() => of([]))),
      niveauxPriorite: this.demandeService.listeNiveauPriorite().pipe(catchError(() => of([]))),
    })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe(({ demande, applications, niveauxPriorite }) => {
        if (!demande) {
          this.notificationService.show('Demande introuvable', 'error', 4000);
          this.router.navigate(['/demandes/mes-demandes']);
          return;
        }

        this.demande = demande;
        this.applications = Array.isArray(applications) ? applications : [];
        this.niveauxPriorite = Array.isArray(niveauxPriorite) ? niveauxPriorite : [];

        // Pré-remplissage du formulaire
        const resolvedAppCode = this.resolveApplicationCode(this.demande?.application);
        const resolvedNpCode = this.resolveNiveauPrioriteCode(this.demande?.niveaupriorite);
        const resolvedType = (this.demande?.typeDemande || '').toString().toLowerCase();

        this.demandeForm.patchValue({
          objet: this.demande?.objet ?? '',
          description: this.demande?.description ?? '',
          codeapp: resolvedAppCode ?? '',
          codenp: resolvedNpCode ?? '',
          codeDepartement: this.demande?.departement ?? '',
          codetype: resolvedType || '',
        });

        this.demandeForm.markAsPristine();
      });
  }

  goBack(): void {
    this.router.navigate(['/demandes', this.demandeId]);
  }

  onFileSelected($event: Event): void {
    const input = $event.target as HTMLInputElement;
    const file = input.files && input.files.length > 0 ? input.files[0] : null;
    this.selectedFile = file;
    this.selectedFileName = file ? file.name : null;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    const file = event.dataTransfer?.files?.[0] ?? null;
    this.selectedFile = file;
    this.selectedFileName = file ? file.name : null;
  }

  removeSelectedFile(): void {
    this.selectedFile = null;
    this.selectedFileName = null;
  }

  save(): void {
    if (this.demandeForm.invalid || this.isSaving) {
      this.demandeForm.markAllAsTouched();
      return;
    }

    const { objet, description, codeapp, codenp, codeDepartement, codetype } = this.demandeForm.value;

    const npId = this.getNiveauPrioriteIdFromCode(codenp);
    if (!npId) {
      this.notificationService.show('Niveau de priorité invalide', 'error', 4000);
      return;
    }

    this.isSaving = true;

    this.demandeService
      .editDemande({
        id: this.demandeId,
        objet,
        description,
        niveauPrioriteId: npId
      })
      .pipe(
        finalize(() => {
          this.isSaving = false;
        })
      )
      .subscribe({
        next: () => {
          // Si une pièce jointe est sélectionnée, on l'ajoute après l'édition
          if (this.selectedFile) {
            this.demandeService.addDocument(this.demandeId, this.selectedFile).subscribe({
              next: () => {
                this.notificationService.show('Demande mise à jour', 'success', 2500);
                this.router.navigate(['/demandes', this.demandeId]);
              },
              error: () => {
                this.notificationService.show('Demande mise à jour, mais pièce jointe non ajoutée', 'warning', 4500);
                this.router.navigate(['/demandes', this.demandeId]);
              },
            });
            return;
          }

          this.notificationService.show('Demande mise à jour', 'success', 2500);
          this.router.navigate(['/demandes', this.demandeId]);
        },
        error: (err) => {
          console.error('Erreur lors de la mise à jour:', err);
          const msg =
            err?.error?.message ??
            err?.error?.detail ??
            (Array.isArray(err?.error?.errors) ? err.error.errors.map((e: any) => e?.message ?? e).join(', ') : null) ??
            err?.error ??
            err?.message ??
            'Erreur lors de la mise à jour de la demande';
          this.notificationService.show(String(msg), 'error', 6000);
        },
      });
  }

  // ----- Helpers affichage / mapping ----- //
  getApplicationLabelByCode(code: string | null | undefined): string {
    if (!code) return '—';
    const app = this.applications.find(a => (a?.code || '').toString() === code.toString());
    return (app?.libelle || app?.nom || app?.code || code).toString();
  }

  resolveApplicationCode(appValue: any): string | null {
    if (!appValue) return null;
    const raw = appValue.toString().trim();
    const byCode = this.applications.find(a => (a?.code || '').toString().toLowerCase() === raw.toLowerCase());
    if (byCode?.code) return byCode.code;
    const byLabel = this.applications.find(a => (a?.libelle || a?.nom || '').toString().toLowerCase() === raw.toLowerCase());
    return byLabel?.code ?? null;
  }

  resolveNiveauPrioriteCode(npValue: any): string | null {
    if (!npValue) return null;
    const raw = npValue.toString().trim();
    const byCode = this.niveauxPriorite.find(n => (n?.code || '').toString().toLowerCase() === raw.toLowerCase());
    if (byCode?.code) return byCode.code;
    const byLabel = this.niveauxPriorite.find(n => (n?.libelle || '').toString().toLowerCase() === raw.toLowerCase());
    return byLabel?.code ?? null;
  }

  private getNiveauPrioriteIdFromCode(code: string | null | undefined): number | null {
    if (!code) return null;
    const raw = code.toString().trim().toLowerCase();
    const match = this.niveauxPriorite.find((n: any) => {
      const c = (n?.code || '').toString().trim().toLowerCase();
      const label = (n?.libelle || '').toString().trim().toLowerCase();
      return c === raw || label === raw;
    });
    if (match) {
      const possibleId = (match as any).id ?? (match as any).niveauPrioriteId ?? (match as any).niveauprioriteId;
      if (typeof possibleId === 'number' && !Number.isNaN(possibleId)) return possibleId;
      if (typeof possibleId === 'string') {
        const parsed = parseInt(possibleId, 10);
        return Number.isNaN(parsed) ? null : parsed;
      }
    }
    // Fallback : si la demande a niveaupriorite en objet avec id, et que le code correspond
    const np = this.demande?.niveaupriorite ?? this.demande?.niveauPriorite;
    if (np && typeof np === 'object') {
      const npCode = (np.code ?? np.libelle ?? '').toString().trim().toLowerCase();
      if (npCode === raw) {
        const id = np.id ?? np.niveauPrioriteId ?? np.niveauprioriteId;
        if (typeof id === 'number' && !Number.isNaN(id)) return id;
        if (typeof id === 'string') {
          const parsed = parseInt(id, 10);
          return Number.isNaN(parsed) ? null : parsed;
        }
      }
    }
    return null;
  }

  getDocumentDownloadUrl(doc: any): string {
    if (doc?.url) return doc.url;
    if (doc?.chemin) {
      const c = doc.chemin as string;
      if (c.startsWith('http://') || c.startsWith('https://')) return c;
      try {
        const origin = new URL(environment.apiUrl).origin;
        return origin + (c.startsWith('/') ? c : '/' + c);
      } catch {
        return c;
      }
    }
    return '#';
  }
}
