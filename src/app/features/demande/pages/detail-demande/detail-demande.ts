import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { NotificationService } from '../../../../services/notification.service';
import { StatistiqueService,  ValidationAction } from '../../../statistique/services/statistique-service';
import { AuthService } from '../../../../core/service/auth.service';
import { Role } from '../../../../core/models/role';
import { DemandeService } from '../../services/demande-service';


@Component({
  selector: 'app-detail-demande',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterModule],
  templateUrl: './detail-demande.html',
  styleUrl: './detail-demande.css',
})
export class DetailDemande implements OnInit {
  demande: any = null;
  isLoading = true;
  activeTab = 'commentaires';
  newComment = '';
  validationCommentaire: any;
  validationAction: any;
  isValidating: any;
  openValidationModal = false; // Ajouter cette propriété
  validationType: 'VALIDATION' | 'REJET' = 'VALIDATION';
  openResolueModal = false;
  resolueCommentaire = '';
  isSubmittingResolue = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private demandeService: DemandeService,
    private notificationService: NotificationService,
    private statistiqueService: StatistiqueService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef // Injecter ChangeDetectorRef
  ) { }

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    // Utiliser setTimeout pour éviter l'erreur ExpressionChangedAfterItHasBeenCheckedError
    setTimeout(() => {
      this.demandeService.getDemande(id).subscribe({
        next: (data) => {
          this.demande = data;
          this.loadCommentaires(id);
          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Erreur lors du chargement de la demande:', err);
          this.isLoading = false;
          if (!this.demande) {
            this.notificationService.show('Erreur lors du chargement de la demande', 'error', 5000);
          }
          this.cdr.detectChanges();
        }
      });
    }, 0);
  }

  setActiveTab(tab: string): void {
    this.activeTab = tab;
  }

  goToEdit(): void {
    if (this.demande) {
      this.router.navigate(['/edit-demande', this.demande.id]);
    }
  }
  
//   valider(demandeId: number) {
//   const commentaire = this.validationCommentaire;

//   this.demandeService.validerDemande(demandeId, this.validationAction, commentaire)
//     .subscribe({
//       next: (response) => {
//         console.log('Demande validée avec succès', response);
//         alert('Demande validée avec succès');
//       },
//       error: (err) => {
//         console.error('Erreur lors de la validation', err);
//         alert('Erreur lors de la validation');
//       }
//     });
// }

 
  /** Statut affiché : statutfinal si défini, sinon statut */
  getDisplayStatus(d: { statut?: string; statutfinal?: string | null } | null): string {
    if (!d) return '';
    return (d.statutfinal != null && d.statutfinal !== '') ? d.statutfinal : (d.statut ?? '');
  }

  getStatusClass(statut: string): string {
    if (!statut) return 'badge-status-default';
    const normalized = (statut || '').toString().toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_');
    return `badge-status-${normalized}`;
  }

  getStatusLabel(statut: string): string {
    if (!statut) return 'Inconnu';
    const labelMap: Record<string, string> = {
      'CREE': 'Créé', 'CREÉ': 'Créé', 'CREEE': 'Créé', 'CREATED': 'Créé',
      'EN_COURS': 'En cours', 'ENCOURS': 'En cours',
      'TERMINE': 'Terminé', 'TERMINÉ': 'Terminé', 'TERMINEE': 'Terminée', 'DONE': 'Terminé',
      'RESOLU': 'Résolu', 'RÉSOLU': 'Résolu',
      'EN_ATTENTE': 'En attente', 'ENATTENTE': 'En attente'
    };
    return labelMap[(statut || '').toString().toUpperCase().replace(/\s+/g, '_')] || (statut || '').toString();
  }

  getPriorityClass(priority: string): string {
    if (!priority) return 'badge-priority-default';
    const normalized = (priority || '').toString().toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_');
    return `badge-priority-${normalized}`;
  }

  getPriorityLabel(priority: string): string {
    if (!priority) return 'Normal';
    const labelMap: Record<string, string> = {
      'NON_URGENT': 'Non urgent', 'NONURGENT': 'Non urgent',
      'NORMAL': 'Normal', 'ELEVE': 'Élevé', 'ÉLEVÉ': 'Élevé', 'ELEVEE': 'Élevé',
      'URGENT': 'Urgent'
    };
    return labelMap[(priority || '').toString().toUpperCase().replace(/\s+/g, '_')] || (priority || '').toString();
  }

  getApplicationDisplay(app: string | unknown): string {
    const s = this.getApplicationString(app);
    return s || '—';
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

  /** Affiche le nom de l'utilisateur qui a créé la demande. */
  getCreatedByName(): string {
    if (!this.demande) return '—';
    const d = this.demande as Record<string, unknown>;
    const possibleCreator =
      d['createdBy'] ?? d['createdby'] ?? d['createBy'] ?? d['created_by'] ??
      d['userinput'] ?? d['demandeur'] ?? d['createur'] ?? d['creator'] ?? d['user'] ?? d['utilisateur'];
    if (typeof possibleCreator === 'string' && possibleCreator.trim().length > 0) return possibleCreator.trim();
    if (possibleCreator && typeof possibleCreator === 'object') {
      const o = possibleCreator as Record<string, unknown>;
      const fullName = o['fullName'] ?? o['fullname'] ?? o['nomComplet'] ?? o['nom_complet'];
      if (typeof fullName === 'string' && fullName.trim().length > 0) return fullName.trim();
      const prenom = o['prenom'] ?? o['firstName'] ?? o['firstname'];
      const nom = o['nom'] ?? o['lastName'] ?? o['lastname'];
      const composed = [prenom, nom].filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map((v) => v.trim()).join(' ');
      if (composed.length > 0) return composed;
      const single = o['nom'] ?? o['username'] ?? o['userName'] ?? o['name'] ?? o['login'];
      if (typeof single === 'string' && single.trim().length > 0) return single.trim();
    }
    return '—';
  }

  isAddingComment = false;

  /** Charge les commentaires via GET /commentaire/{id}/commentaires et les met à jour sur la demande. */
  loadCommentaires(demandeId: number): void {
    this.demandeService.getCommentaires(demandeId).subscribe({
      next: (list) => {
        if (this.demande) {
          this.demande.commentaires = Array.isArray(list) ? list : [];
        }
        this.cdr.detectChanges();
      },
      error: () => {
        if (this.demande) {
          this.demande.commentaires = this.demande.commentaires ?? [];
        }
      }
    });
  }

  addComment(): void {
    const texte = this.newComment?.trim();
    if (!texte || !this.demande?.id) return;

    this.isAddingComment = true;
    this.demandeService.addCommentaire(this.demande.id, texte).subscribe({
      next: () => {
        this.newComment = '';
        this.notificationService.show('Commentaire ajouté avec succès', 'success', 3000);
        this.loadCommentaires(this.demande.id);
      },
      error: (err) => {
        const msg =
          err?.error?.message ??
          err?.error?.detail ??
          (Array.isArray(err?.error?.errors) ? err.error.errors.map((e: any) => e?.message ?? e).join(', ') : null) ??
          err?.message ??
          'Erreur lors de l\'ajout du commentaire.';
        this.notificationService.show(String(msg), 'error', 5000);
      },
      complete: () => {
        this.isAddingComment = false;
        this.cdr.detectChanges();
      }
    });
  }

  get historique(): any[] {
    const d = this.demande;
    if (!d) return [];
    const h = d.historique ?? d.historiques ?? d.statutHistorique ?? d.history ?? [];
    if (!Array.isArray(h)) return [];
    const list = [...h];
    list.sort((a, b) => {
      const dateA = this.getHistoriqueDate(a);
      const dateB = this.getHistoriqueDate(b);
      const timeA = dateA ? new Date(dateA).getTime() : 0;
      const timeB = dateB ? new Date(dateB).getTime() : 0;
      return timeB - timeA;
    });
    return list;
  }

  /** Date d'un item historique (backend peut renvoyer datecreate, dateCreate, date, etc.). */
  getHistoriqueDate(item: any): string {
    return (item?.datecreate ?? item?.dateCreate ?? item?.date ?? item?.createdAt ?? '') ?? '';
  }

  /** Utilisateur d'un item historique. */
  getHistoriqueUser(item: any): string {
    return (item?.userinput ?? item?.user ?? item?.username ?? item?.auteur ?? '—') ?? '—';
  }

  getHistoriqueLabel(item: any): string {
    const ancien = this.getStatutLabelFromItem(item, 'ancien');
    const nouveau = this.getStatutLabelFromItem(item, 'nouveau');
    return ancien + ' → ' + nouveau;
  }

  private getStatutLabelFromItem(item: any, type: 'ancien' | 'nouveau'): string {
    const statut = type === 'ancien' ? item?.ancienstatut : item?.nouveaustatut;
    if (statut == null) return '—';
    if (typeof statut === 'string') return statut;
    return (statut.libelle ?? statut.label ?? statut.code ?? statut.name ?? '—') ?? '—';
  }

  /** Nom de l'utilisateur qui a envoyé le commentaire. */
  getCommentAuteur(c: any): string {
    const v = c?.auteur ?? c?.userinput ?? c?.nom ?? c?.username ?? c?.userName ?? c?.user ?? c?.createdBy ?? '';
    return typeof v === 'string' ? v : (v?.nom ?? v?.username ?? '—') || '—';
  }

  /** Date d'un commentaire. */
  getCommentDate(c: any): string {
    return (c?.dateCreation ?? c?.datecreate ?? c?.date ?? '') as string;
  }

  /** Texte du commentaire. */
  getCommentContenu(c: any): string {
    return (c?.texte ?? c?.contenu ?? c?.commentaire ?? c?.message ?? '') as string;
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

  redirectToPartner(): void {
    if (!this.demande) return;
    if (confirm('Voulez-vous rediriger cette demande vers un partenaire ?')) {
      // TODO: Implémenter la logique de redirection vers partenaire
      this.notificationService.show('Demande redirigée vers partenaire', 'success', 3000);
    }
  }


  markAsResolved(): void {
    // Ancienne action "Valider" conservée pour compatibilité éventuelle
    this.openValidationModalMethod('CLOSE');
  }

  openRejectModal(): void {
    this.rejectDemande();
  }

  openCloseModal(): void {
    this.openValidationModalMethod('CLOSE');
  }

  openValidationModalMethod(action: ValidationAction | 'REJET'): void {
    this.validationType = action === 'REJET' ? 'REJET' : 'VALIDATION';
    this.validationAction = action;
    this.openValidationModal = true;
    this.validationCommentaire = '';
    this.isValidating = false;
  }

  rejectDemande(): void {
    this.validationType = 'REJET';
    this.validationAction = 'REJET';
    this.openValidationModal = true;
    this.validationCommentaire = '';
    this.isValidating = false;
  }

  closeValidationModal(): void {
    this.openValidationModal = false;
    this.validationAction = null
    this.validationCommentaire = '';
    this.isValidating = false;
    this.validationType = 'VALIDATION';
  }

  submitValidation(): void {
    if (!this.validationCommentaire?.trim()) {
      this.notificationService.show('Le commentaire est obligatoire', 'error', 3000);
      return;
    }

    this.isValidating = true;

    const id = this.demande.id;

    const buildMessage = (baseMessage: string, response: any): string => {
      if (!response) {
        return baseMessage;
      }

      const backendMessage =
        (typeof response === 'string' && response) ||
        response.message ||
        response.detail ||
        response.error ||
        response.status ||
        response.result;

      return backendMessage
        ? `${baseMessage} : ${backendMessage}`
        : baseMessage;
    };

    const handleSuccess = (baseMessage: string, response: any) => {
      const finalMessage = buildMessage(baseMessage, response);
      this.notificationService.show(finalMessage, 'success', 3000);
      this.closeValidationModal();

      this.demandeService.getDemande(id).subscribe({
        next: (data) => {
          this.demande = data;
          this.cdr.detectChanges();
        }
      });
    };

    const handleError = (err: any, defaultMessage: string) => {
      console.error(defaultMessage, err);
      const errorMsg = err.error?.message || err.message || defaultMessage;
      this.notificationService.show(errorMsg, 'error', 5000);
      setTimeout(() => {
        this.isValidating = false;
        this.cdr.detectChanges();
      }, 0);
    };

    if (this.validationType === 'REJET') {
      this.demandeService.rejeterDemande(id, this.validationCommentaire).subscribe({
        next: (response) => {
          console.log('Demande rejetée avec succès', response);
          handleSuccess('Demande rejetée avec succès', response);
        },
        error: (err) => {
          handleError(err, 'Erreur lors du rejet de la demande');
        }
      });
    } else {
      this.demandeService.validerDemande(id, this.validationAction, this.validationCommentaire).subscribe({
        next: (response) => {
          console.log(`Demande ${this.validationAction} avec succès`, response); 
          
          const actionLabel = this.validationAction === 'CLOSE'
                            ? 'validée et clôturée'
                            : this.validationAction === 'ESCALADE_ADMIN'
                            ? 'escaladée vers admin'
                            : 'escaladée vers partenaire';
          
          handleSuccess(`Demande ${actionLabel} avec succès`, response);
        },
        error: (err) => {
          handleError(err, 'Erreur lors de la validation de la demande');
        }
      });
    }
  }

  escaladerAdmin(): void {
    this.openValidationModalMethod('ESCALADE_ADMIN');
  }

  escaladerPartenaire(): void {
    this.openValidationModalMethod('ESCALADE_PARTENAIRE');
  }

  isSI(): boolean {
    return this.authService.hasRole(Role.SI);
  }

  isAdmin(): boolean {
    return this.authService.hasRole(Role.ADMIN);
  }

  isPartenaire(): boolean {
    return this.authService.hasRole(Role.PARTENAIRE);
  }

  canValidateOrReject(): boolean {
    // SI, Admin et Partenaire peuvent valider / rejeter
    return this.authService.hasAnyRole([Role.SI, Role.ADMIN, Role.PARTENAIRE]);
  }

  canClose(): boolean {
    // Clôture réservée à SI et Admin
    return this.authService.hasAnyRole([Role.SI, Role.ADMIN]);
  }

  /** Escalade vers Admin : réservée aux agents SI uniquement (pas aux Admin). */
  canEscalateToAdmin(): boolean {
    // Escalade vers Admin : réservée aux agents SI, pas aux Admin déjà au plus haut niveau
    return this.isSI() && !this.isAdmin();
  }

  canEscalateToPartenaire(): boolean {
    return this.isAdmin();
  }

  /** True si le statut indique que la demande a été rejetée. */
  isDemandeRejetee(): boolean {
    const s = this.getDisplayStatus(this.demande);
    if (!s) return false;
    const upper = String(s).toUpperCase();
    return upper.includes('REJET') || upper.includes('REJECTED');
  }

  /**
   * Retourne true si la demande est déjà dans un état final (clôturée, rejetée, escaladée, terminée, résolue).
   * Dans ce cas, on ne doit plus afficher les boutons d'action.
   */
  isDemandeTraitee(): boolean {
    const statut = this.getDisplayStatus(this.demande);
    if (!statut) return false;
    const s = String(statut).toUpperCase();
    return s.includes('CLOSE')
      || s.includes('CLOTUR')
      || s.includes('REJET')
      || s.includes('ESCALADE')
      || s.includes('TERMINE')
      || s.includes('RÉSOLU')
      || s.includes('RESOLU');
  }

  /**
   * Demande validée (done) : prête à être marquée résolue via le bouton unique "Résolue".
   */
  isDemandeValideePourResolue(): boolean {
    const s = this.getDisplayStatus(this.demande);
    if (!s) return false;
    const upper = String(s).toUpperCase();
    // Si déjà résolue / clôturée / rejetée -> pas de bouton "Résolue"
    if (upper.includes('RESOLU') || upper.includes('CLOTUR') || upper.includes('REJET') || upper.includes('CLOSE')) {
      return false;
    }
    return upper.includes('VALID') || upper.includes('DONE') || upper.includes('VALIDEE');
  }

  /** Afficher uniquement le bouton "Résolue" (SI ou Admin). */
  canShowResolueButton(): boolean {
    if (!this.demande) {
      return false;
    }
    if (this.isDemandeRejetee()) {
      return false;
    }
    if (!this.isDemandeValideePourResolue()) {
      return false;
    }
    return this.authService.hasAnyRole([Role.SI, Role.ADMIN]);
  }

  /**
   * Indique si les boutons d'action (Valider / Rejeter / Clôturer / Escalader) doivent être visibles.
   * Masqués si la demande est déjà traitée ou en mode "Résolue".
   */
  canShowActions(): boolean {
    if (!this.demande) {
      return false;
    }
    if (this.isDemandeRejetee()) {
      return false;
    }
    if (this.canShowResolueButton()) {
      return false;
    }
    if (this.isDemandeTraitee()) {
      return false;
    }
    return this.canValidateOrReject()
      || this.canEscalateToAdmin()
      || this.canEscalateToPartenaire();
  }

  openResolueModalMethod(): void {
    this.openResolueModal = true;
    this.resolueCommentaire = '';
    this.isSubmittingResolue = false;
  }

  closeResolueModal(): void {
    this.openResolueModal = false;
    this.resolueCommentaire = '';
    this.isSubmittingResolue = false;
  }

  submitResolue(): void {
    if (!this.demande?.id) {
      return;
    }
    this.isSubmittingResolue = true;
    const id = this.demande.id;
    const commentaire = this.resolueCommentaire?.trim() ?? '';

    this.demandeService.validerDemande(id, 'RESOLU', commentaire).subscribe({
      next: (response: any) => {
        const msg =
          (response?.message ?? response?.detail ?? 'Demande marquée comme résolue.') as string;
        this.notificationService.show(String(msg), 'success', 4000);
        this.closeResolueModal();

        // Recharger les données pour mettre à jour le statut / historique
        this.demandeService.getDemande(id).subscribe({
          next: (data) => {
            this.demande = data;
            this.cdr.detectChanges();
          }
        });
      },
      error: (err: any) => {
        this.isSubmittingResolue = false;
        const errorMsg =
          err?.error?.message ??
          err?.error?.detail ??
          err?.message ??
          'Erreur lors du marquage en résolue.';
        this.notificationService.show(String(errorMsg), 'error', 5000);
      }
    });
  }
}