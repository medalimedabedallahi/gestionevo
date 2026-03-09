import { Injectable } from '@angular/core';

import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Demande } from '../models/demande';
import { Dashboard } from '../models/dashbord';
import { AuthService } from '../../../core/service/auth.service';
import { Role } from '../../../core/models/role';

@Injectable({
  providedIn: 'root',
})
export class DemandeService {

  private apiUrl = environment.apiUrl;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  /**
   * Toutes les demandes — réservé à ROLE_ADMIN uniquement.
   * Les autres rôles doivent utiliser getDemandesList() ou getDemandesByEquipes().
   */
  getAllDemandes(): Observable<Demande[]> {
    return this.http.get<Demande[]>(
      `${this.apiUrl}/demande/liste-demande-all`
    );
  }

  /**
   * Demandes des équipes de l'utilisateur SI (ex: SI_ERP, SI_SAGE).
   * Pour ROLE_SI : gère les demandes des applications de son équipe, peut rediriger vers ADMIN.
   */
  getDemandesByEquipes(equipes: string[]): Observable<Demande[]> {
    if (!equipes || equipes.length === 0) {
      return of([]);
    }
    const param = equipes.map((e) => encodeURIComponent(e)).join(',');
    return this.http.get<Demande[]>(
      `${this.apiUrl}/demande/liste-demande-by-equipes?equipes=${param}`
    );
  }

  /**
   * Liste des demandes selon le rôle :
   * - ROLE_ADMIN : toutes les demandes (getAllDemandes).
   * - ROLE_SI : demandes des équipes de l'utilisateur (getDemandesByEquipes(equipes)).
   * - Autres : mes demandes (getMyDemandes).
   */
  getDemandesList(): Observable<Demande[]> {
    if (this.authService.hasRole(Role.ADMIN)) {
      return this.getAllDemandes();
    }
    if (this.authService.hasRole(Role.SI)) {
      const equipes = this.authService.getEquipes();
      if (equipes.length > 0) {
        return this.getDemandesByEquipes(equipes);
      }
    }
    return this.getMyDemandes();
  }

  /**
   * Workflow de validation d'une demande.
   * Backend : POST /demande/{demandeId}/validations/valider?action={action}
   * Body : { commentaire: string }
   */
  validerDemande(demandeId: number, action: string, commentaire: string): Observable<any> {
    const body = { commentaire: (commentaire ?? '').trim() };
    const safeAction = encodeURIComponent(action);

    return this.http.post(
      `${this.apiUrl}/demande/${demandeId}/validations/rejeter`,
      body
    );
  }

  /**
   * Rejet d'une demande.
   * POST /api/evolution/demande/{demandeId}/validations/rejeter
   * Body : { commentaire: string }
   */
  rejeterDemande(demandeId: number, commentaire: string): Observable<any> {
    return this.http.post(
      `${this.apiUrl}/demande/${demandeId}/validations/rejeter`,
      { commentaire: (commentaire ?? '').trim() },
      { headers: { 'Content-Type': 'application/json' } }
    );
  }



  // Récupérer mes demandes (utilisateur connecté)
  getMyDemandes(): Observable<Demande[]> {
    return this.http.get<Demande[]>(
      `${this.apiUrl}/demande/liste-demande-me`
    );
  }

  // Créer une nouvelle demande
  addDemande(formData: FormData, codenp: string, codeapp: string): Observable<Demande> {
    const params = new URLSearchParams();
    if (codenp != null && String(codenp).trim() !== '') params.set('codenp', String(codenp).trim());
    if (codeapp != null && String(codeapp).trim() !== '') params.set('codeapp', String(codeapp).trim());
    const query = params.toString();
    const url = query ? `${this.apiUrl}/demande/create-demande?${query}` : `${this.apiUrl}/demande/create-demande`;
    return this.http.post<Demande>(url, formData);
  }
  
  // listerDemandeByCodeapp(codeapp: string): Observable<Demande[]> {
  //   return this.http.get<Demande[]>(
  //     `${this.apiUrl}/demande/liste-demande-by-codeapp?codeapp=${codeapp}`
  //   );
  // } 
  listeAppp (): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/parametre/liste-application`
    );
  }
   listeNiveauPriorite (): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/parametre/liste-niveau-priorite`
    );
  }


  // Récupérer une demande par ID
  getDemande(id: number): Observable<Demande> {
    return this.http.get<Demande>(
      `${this.apiUrl}/demande/demandedetail/${id}`
    );
  }



  /**
   * Liste des commentaires d'une demande.
   * GET /api/evolution/commentaire/{id}/commentaires
   */
  getCommentaires(demandeId: number): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/commentaire/${demandeId}/commentaires`
    );
  }

  /**
   * Ajouter un commentaire à une demande.
   * POST /api/evolution/commentaire/{id}/add-commentaire
   * Body : { texte: string }
   */
  addCommentaire(demandeId: number, texte: string): Observable<any> {
    const value = (texte ?? '').trim();
    return this.http.post<unknown>(
      `${this.apiUrl}/commentaire/${demandeId}/add-commentaire`,
      { texte: value },
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  /**
   * Modifier une demande existante.
   * PUT /api/evolution/demande/demande-update
   * Body JSON : { id, objet, description, niveauPrioriteId }
   */
  editDemande(update: { id: number; objet: string; description: string; niveauPrioriteId: number }): Observable<Demande> {
    return this.http.put<Demande>(
      `${this.apiUrl}/demande/demande-update`,
      {
        id: Number(update.id),
        objet: update.objet,
        description: update.description,
        niveauPrioriteId: Number(update.niveauPrioriteId),
      },
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Ajouter un document à une demande
  addDocument(id: number, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<any>(
      `${this.apiUrl}/demande/${id}/add-document`,
      formData
    );
  }

  // Supprimer une demande
  deleteDemande(id: number): Observable<void> {
    return this.http.delete<void>(
      `${this.apiUrl}/demande/${id}`
    );
  }

  // Récupérer les données du dashboard
  getDashboard(): Observable <Dashboard> {
    return this.http.get<Dashboard>(
      `${this.apiUrl}/dashboard`
    );
  }

  // Filtrer les demandes par statut
  getDemandsByStatus(status: string): Observable<Demande[]> {
    return this.http.get<Demande[]>(
      `${this.apiUrl}/demande/liste-demande-all?status=${status}`
    );
  }

  // Rechercher des demandes
  searchDemandes(keyword: string): Observable<Demande[]> {
    return this.http.get<Demande []>(
      `${this.apiUrl}/demande/liste-demande-all?search=${keyword}`
    );
  }

  // Récupérer la liste des statuts disponibles
  getListeStatut(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.apiUrl}/demande/liste-statut`
    );
  }
}


