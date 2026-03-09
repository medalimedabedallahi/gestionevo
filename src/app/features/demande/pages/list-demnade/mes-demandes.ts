import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule, DatePipe } from '@angular/common';
import { of, Subscription } from 'rxjs';
import { catchError, finalize, timeout } from 'rxjs/operators';
import { NotificationService } from '../../../../services/notification.service';
import { Demande } from '../../models/demande';
import { DemandeService } from '../../services/demande-service';

@Component({
  selector: 'app-mes-demandes',
  templateUrl: './mes-demandes.html',
  styleUrls: ['./mes-demandes.css'],
  standalone: true,
  imports: [CommonModule, FormsModule],
})
export class MesDemandes implements OnInit, OnDestroy {

  private routerSub?: Subscription;

  demandes: Demande[] = [];
  filteredDemandes: Demande[] = [];
  availableStatuses: any[] = [];
  availableApplications: any[] = [];
  searchTerm: string = '';
  selectedType: string = '';
  selectedStatus: string = '';
  loading = false;
  errorMessage = '';

  // Pagination
  currentPage = 1;
  itemsPerPage = 10;
  readonly Math = Math;

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredDemandes.length / this.itemsPerPage));
  }

  get paginatedDemandes(): Demande[] {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    return this.filteredDemandes.slice(start, start + this.itemsPerPage);
  }

  private loadingTimeout?: ReturnType<typeof setTimeout>;

  constructor(
    private router: Router, 
    private demandeService: DemandeService,
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef
  ) {}
  
  goToAddDemande() {
    this.router.navigate(['/demandes/nouvelle']);
  }

  goToDetail(id: number) {
    this.router.navigate(['/demandes', id]);
  }

  goToEdit(id: number) {
    this.router.navigate(['/demandes', id]);
  }


  onDelete(demande: Demande) {
    if (confirm(`Êtes-vous sûr de vouloir supprimer la demande "${demande.objet}" ?`)) {
      this.demandeService.deleteDemande(demande.id).subscribe({
        next: () => {
          this.notificationService.show('Demande supprimée avec succès', 'success', 3000);
          this.loadDemandes(); // Recharger la liste
        },
        error: (err) => {
          console.error('Erreur lors de la suppression:', err);
          this.notificationService.show('Erreur lors de la suppression de la demande', 'error', 5000);
        }
      });
    }
  } 

  ngOnInit(): void {
    // Charger la liste des statuts et applications disponibles
    this.loadAvailableStatuses();
    this.loadAvailableApplications();
    // Charger les demandes immédiatement
    this.loadDemandes();
  }



  ngOnDestroy(): void {
    // Nettoyer le timeout si le composant est détruit
    if (this.loadingTimeout) {
      clearTimeout(this.loadingTimeout);
    }
  }

  loadDemandes() {
    this.loading = true;
    this.errorMessage = '';
    
    // Nettoyer le timeout précédent s'il existe
    if (this.loadingTimeout) {
      clearTimeout(this.loadingTimeout);
    }

    // Timeout de sécurité : si le chargement prend plus de 6 secondes (légèrement supérieur au timeout HTTP)
    this.loadingTimeout = setTimeout(() => {
      console.warn('Timeout de sécurité déclenché - arrêt forcé du loading');
      // FORCER l'arrêt du loading, peu importe l'état
      this.loading = false;
      this.errorMessage = "Le chargement prend trop de temps. Veuillez réessayer.";
      this.cdr.detectChanges(); // Forcer la mise à jour de la vue
      this.notificationService.show(
        "Le chargement des demandes prend trop de temps. Vérifiez votre connexion.",
        'warning',
        5000
      );
    }, 6000); // 6 secondes (légèrement supérieur au timeout HTTP de 5s)

    this.demandeService.getMyDemandes()
      .pipe(
        timeout(5000), // Timeout de 5 secondes pour la requête HTTP
        catchError((err) => {
          console.error('Erreur lors du chargement:', err);
          
          // Nettoyer le timeout de sécurité
          if (this.loadingTimeout) {
            clearTimeout(this.loadingTimeout);
            this.loadingTimeout = undefined;
          }
          
          let errorMessage = "Erreur lors du chargement des demandes";
          if (err.name === 'TimeoutError' || err.message?.includes('timeout') || err.message?.includes('Timeout')) {
            errorMessage = "Le serveur met trop de temps à répondre. Veuillez réessayer.";
          } else if (err.status === 0 || !err.status) {
            errorMessage = "Impossible de se connecter au serveur. Vérifiez votre connexion.";
          }
          
          this.errorMessage = errorMessage;
          this.notificationService.show(errorMessage, 'error', 5000);
          return of([]); // Retourner un tableau vide en cas d'erreur
        }),
        finalize(() => {
          // GARANTIR que le loading s'arrête TOUJOURS, même en cas d'erreur
          console.log('Finalize appelé - arrêt du loading');
          this.loading = false;
          
          // Nettoyer le timeout de sécurité
          if (this.loadingTimeout) {
            clearTimeout(this.loadingTimeout);
            this.loadingTimeout = undefined;
          }
          
          // Forcer la détection de changement pour mettre à jour la vue
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => {
          console.log('Données reçues :', data);  
          this.demandes = Array.isArray(data) ? data : [];
          // Trier par ordre décroissant (plus récentes en premier)
          this.demandes.sort((a, b) => {
            const dateA = new Date(a.datecreate).getTime();
            const dateB = new Date(b.datecreate).getTime();
            return dateB - dateA; // Ordre décroissant
          });
          this.applyFilters();
          // Forcer la mise à jour de la vue
          this.cdr.detectChanges();
        },
        error: (err) => {
          // Cette erreur devrait être gérée par catchError, mais au cas où
          console.error('Erreur non gérée:', err);
          // Le finalize s'occupera de mettre loading à false
        }
      });
  }

  /** Statut affiché : statutfinal si défini, sinon statut */
  getDisplayStatus(d: { statut?: string; statutfinal?: string | null }): string {
    return (d.statutfinal != null && d.statutfinal !== '') ? d.statutfinal : (d.statut ?? '');
  }

  getStatusClass(statut: string): string {
    if (!statut) return 'badge-status-default';
    const normalized = statut.toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_');
    return `badge-status-${normalized}`;
  }

  getStatusIcon(statut: string): string {
    if (!statut) return 'bi-circle';
    const normalized = statut.toUpperCase().replace(/\s+/g, '_');
    const statusMap: Record<string, string> = {
      'CREE': 'bi-circle', 'CREATED': 'bi-circle',
      'CREÉ': 'bi-circle', 'CREEE': 'bi-circle',
      'EN_COURS': 'bi-clock-history', 'ENCOURS': 'bi-clock-history',
      'TERMINE': 'bi-check-circle-fill', 'TERMINÉ': 'bi-check-circle-fill',
      'TERMINEE': 'bi-check-circle-fill', 'DONE': 'bi-check-circle-fill',
      'RESOLU': 'bi-check-all', 'RÉSOLU': 'bi-check-all',
      'EN_ATTENTE': 'bi-hourglass-split', 'ENATTENTE': 'bi-hourglass-split',
      'EN ATTENTE': 'bi-hourglass-split'
    };
    return statusMap[normalized] || 'bi-circle';
  }

  getStatusLabel(statut: string): string {
    if (!statut) return 'Inconnu';
    const upper = (statut || '').toString().toUpperCase().replace(/\s+/g, '_');
    const labelMap: Record<string, string> = {
      'CREE': 'Créé',
      'CREATED': 'Créé',
      'EN_COURS': 'En cours',
      'EN_COURS_DE_TRAITEMENT_SI': 'En cours de validation',
      'TERMINE': 'Terminé',
      'DONE': 'Terminé',
      'VALIDEE': 'Terminée',
      'REJETE': 'Rejeté',
      'REJECTED': 'Rejeté',
      'RESOLU': 'Résolu',
      'RÉSOLU': 'Résolu',
      'EN_ATTENTE': 'En attente'
    };
    return labelMap[upper] || upper.replace(/_/g, ' ');
  }

  getPriorityClass(priority: string): string {
    if (!priority) return 'badge-priority-default';
    const normalized = priority.toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_');
    return `badge-priority-${normalized}`;
  }

  getPriorityIcon(priority: string): string {
    if (!priority) return 'bi-dash-circle';
    const normalized = priority.toUpperCase().replace(/\s+/g, '_');
    const priorityMap: Record<string, string> = {
      'NON_URGENT': 'bi-arrow-down-circle',
      'NONURGENT': 'bi-arrow-down-circle',
      'NORMAL': 'bi-dash-circle',
      'ELEVE': 'bi-arrow-up-circle',
      'ÉLEVÉ': 'bi-arrow-up-circle',
      'ELEVEE': 'bi-arrow-up-circle',
      'URGENT': 'bi-exclamation-triangle-fill'
    };
    return priorityMap[normalized] || 'bi-dash-circle';
  }

  getPriorityLabel(priority: string): string {
    if (!priority) return 'Normal';
    const normalized = priority.toUpperCase().replace(/_/g, ' ');
    const labelMap: Record<string, string> = {
      'NON_URGENT': 'Non urgent',
      'NORMAL': 'Normal',
      'ELEVE': 'Élevé',
      'URGENT': 'Urgent'
    };
    return labelMap[priority.toUpperCase()] || normalized;
  }

  applyFilters(): void {
    this.currentPage = 1; // Réinitialiser la page lors d'un changement de filtre
    const search = (this.searchTerm || '').trim().toLowerCase();
    const type = (this.selectedType || '').trim();
    const status = (this.selectedStatus || '').trim();

    this.filteredDemandes = this.demandes.filter(demande => {
      const matchesSearch = !search ||
        (demande.objet || '').toLowerCase().includes(search) ||
        (demande.description || '').toLowerCase().includes(search);

      const appStr = this.getApplicationString(demande.application);
      const matchesType = !type ||
        appStr.toLowerCase() === type.toLowerCase() ||
        type.toLowerCase() === appStr.toLowerCase();

      const statutStr = this.getDisplayStatus(demande).trim();
      const statusNorm = status.toLowerCase();
      const statutNorm = statutStr.toLowerCase();
      const matchesStatus = !status ||
        statutNorm === statusNorm ||
        this.getStatusLabel(statutStr).toLowerCase() === statusNorm;

      return matchesSearch && matchesType && matchesStatus;
    });
    this.cdr.markForCheck();
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.cdr.markForCheck();
    }
  }

  private getApplicationString(app: string | unknown): string {
    if (app == null) return '';
    if (typeof app === 'string') return app.trim();
    if (typeof app === 'object' && app !== null) {
      const o = app as Record<string, unknown>;
      return String(o['nom'] ?? o['libelle'] ?? o['code'] ?? o['name'] ?? '').trim();
    }
    return String(app).trim();
  }

  getUniqueApplications(): string[] {
    const apps = this.demandes.map(d => this.getApplicationString(d.application)).filter(Boolean);
    return [...new Set(apps)].sort((a, b) => a.localeCompare(b));
  }

  getUniqueStatuses(): string[] {
    const statuses = this.demandes.map(d => this.getDisplayStatus(d).trim()).filter(Boolean);
    return [...new Set(statuses)].sort((a, b) => a.localeCompare(b));
  }

  getUniqueApplicationsForFilter(): string[] {
    const fromDemandes = this.demandes.map(d => this.getApplicationString(d.application)).filter(Boolean);
    const fromApi = (this.availableApplications || []).map((app: unknown) => {
      if (typeof app === 'string') return app;
      const o = app as Record<string, unknown>;
      return String(o['nom'] ?? o['libelle'] ?? o['code'] ?? o['name'] ?? '').trim();
    }).filter(Boolean);
    return [...new Set([...fromDemandes, ...fromApi])].sort((a, b) => a.localeCompare(b));
  }

  getUniqueStatusesForFilter(): string[] {
    const fromDemandes = this.demandes.map(d => this.getDisplayStatus(d).trim()).filter(Boolean);
    const fromApi = (this.availableStatuses || []).map((s: unknown) => {
      if (typeof s === 'string') return s;
      const o = s as Record<string, unknown>;
      return String(o['code'] ?? o['nom'] ?? o['libelle'] ?? '').trim();
    }).filter(Boolean);
    const byLabel = this.demandes.map(d => this.getStatusLabel(this.getDisplayStatus(d))).filter(Boolean);
    return [...new Set([...fromDemandes, ...fromApi, ...byLabel])].sort((a, b) => a.localeCompare(b));
  }

  getApplicationDisplay(app: string | unknown): string {
    const s = this.getApplicationString(app);
    return s || '—';
  }

  loadAvailableStatuses(): void {
    this.demandeService.getListeStatut().subscribe({
      next: (data) => {
        console.log('Statuts disponibles:', data);
        this.availableStatuses = Array.isArray(data) ? data : [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erreur lors du chargement des statuts:', err);
        this.availableStatuses = [];
      }
    });
  }

  loadAvailableApplications(): void {
    this.demandeService.listeAppp().subscribe({
      next: (data) => {
        console.log('Applications disponibles:', data);
        this.availableApplications = Array.isArray(data) ? data : [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erreur lors du chargement des applications:', err);
        this.availableApplications = [];
      }
    });
  }

  getCreatedByName(demande: Demande): string {
    const demandeRecord = demande as unknown as Record<string, unknown>;
    const possibleCreator =
      demandeRecord['createdBy'] ??
      demandeRecord['createdby'] ??
      demandeRecord['createBy'] ??
      demandeRecord['created_by'] ??
      demandeRecord['userinput'] ??
      demandeRecord['demandeur'] ??
      demandeRecord['createur'] ??
      demandeRecord['creator'] ??
      demandeRecord['user'] ??
      demandeRecord['utilisateur'];

    if (typeof possibleCreator === 'string' && possibleCreator.trim().length > 0) {
      return possibleCreator.trim();
    }

    if (possibleCreator && typeof possibleCreator === 'object') {
      const creatorObject = possibleCreator as Record<string, unknown>;

      const fullName =
        creatorObject['fullName'] ??
        creatorObject['fullname'] ??
        creatorObject['nomComplet'] ??
        creatorObject['nom_complet'];

      if (typeof fullName === 'string' && fullName.trim().length > 0) {
        return fullName.trim();
      }

      const firstName =
        creatorObject['prenom'] ??
        creatorObject['firstName'] ??
        creatorObject['firstname'];

      const lastName =
        creatorObject['nom'] ??
        creatorObject['lastName'] ??
        creatorObject['lastname'];

      const composedName = [firstName, lastName]
        .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
        .map(value => value.trim())
        .join(' ');

      if (composedName.length > 0) {
        return composedName;
      }

      const single = creatorObject['nom'] ?? creatorObject['username'] ?? creatorObject['userName'] ?? creatorObject['name'] ?? creatorObject['login'];
      if (typeof single === 'string' && single.trim().length > 0) {
        return single.trim();
      }
    }

    return '—';
  }
}


