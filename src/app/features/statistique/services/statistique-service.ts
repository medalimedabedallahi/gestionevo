import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { DemandeService } from '../../demande/services/demande-service';
import { HttpClient } from '@angular/common/http';

export interface StatistiqueData {
  totalDemandes: number;
  demandesResolues: number;
  demandesEnCours: number;
  demandesRejetees: number;
  delaiMoyen: number;
  demandesParPriorite: Record<string, number>;
  demandesParType: Record<string, number>;
  demandesParStatut: Record<string, number>;
  demandesParApplication: Record<string, number>;
  demandesParDepartement: Record<string, number>;
}

export type ValidationAction = 'CLOSE'  | 'ESCALADE_ADMIN' | 'ESCALADE_PARTENAIRE'  ;

@Injectable({
  providedIn: 'root',
})
export class StatistiqueService {

  constructor( private http: HttpClient,
    private demandeService: DemandeService
  ) {}

  /**
   * Récupère les demandes selon le rôle (ADMIN: toutes, SI: ses équipes, autre: mes demandes) et calcule les statistiques.
   */
  getStatistiques(): Observable<StatistiqueData> {
    return this.demandeService.getDemandesList().pipe(
      map((demandes) => this.calculerStatistiques(demandes))
    );
  }

  /**
   * Valide une demande
   */
  validerDemande(demandeId: string, action: ValidationAction, commentaire: string): Observable<any> {
    return this.http.post(
      `${environment.apiUrl}/demande/${demandeId}/validations/${action}`,
      { commentaire }
    );
  }

  /**
   * Calcule les statistiques à partir des demandes
   */
  private calculerStatistiques(demandes: any[]): StatistiqueData {
    const stats: StatistiqueData = {
      totalDemandes: demandes.length,
      demandesResolues: 0,
      demandesEnCours: 0,
      demandesRejetees: 0,
      delaiMoyen: 0,
      demandesParPriorite: {},
      demandesParType: {},
      demandesParStatut: {},
      demandesParApplication: {},
      demandesParDepartement: {}
    };

    if (demandes.length === 0) return stats;

    let totalDelai = 0;
    let demandesAvecDelai = 0;

    demandes.forEach((demande) => {
      // Compter par statut (codes API: DONE = résolues, REJETE/REJECTED = rejetées)
      const statut = (demande.statut || '').toString().toUpperCase().trim();
      const statutNorm = statut.replace(/\s+/g, '_');
      stats.demandesParStatut[statutNorm] =
        (stats.demandesParStatut[statutNorm] || 0) + 1;

      if (statut === 'DONE' || statutNorm.includes('TERMIN') || statutNorm.includes('RÉSOLU') || statutNorm.includes('RESOLU')) {
        stats.demandesResolues++;
      } else if (statutNorm.includes('REJET') || statutNorm === 'REJECTED') {
        stats.demandesRejetees++;
      } else if (statutNorm.includes('COURS')) {
        stats.demandesEnCours++;
      }

      // Compter par priorité
      const priorite = demande.niveaupriorite?.toUpperCase() || 'NORMAL';
      stats.demandesParPriorite[priorite] = 
        (stats.demandesParPriorite[priorite] || 0) + 1;

      // Compter par type
      const type = demande.typeDemande?.toUpperCase() || 'SERVICE';
      stats.demandesParType[type] = 
        (stats.demandesParType[type] || 0) + 1;

      // Compter par application
      const app = demande.application || 'NON SPÉCIFIÉ';
      stats.demandesParApplication[app] = 
        (stats.demandesParApplication[app] || 0) + 1;

      // Compter par département
      const dept = demande.departement || 'NON SPÉCIFIÉ';
      stats.demandesParDepartement[dept] = 
        (stats.demandesParDepartement[dept] || 0) + 1;

      // Calculer le délai moyen en jours
      if (demande.datecreate) {
        const dateCreation = new Date(demande.datecreate);
        const dateNow = new Date();
        const delaiJours = Math.floor(
          (dateNow.getTime() - dateCreation.getTime()) / (1000 * 60 * 60 * 24)
        );
        totalDelai += delaiJours;
        demandesAvecDelai++;
      }
    });

    stats.delaiMoyen = demandesAvecDelai > 0 
      ? Math.round(totalDelai / demandesAvecDelai) 
      : 0;

    return stats;
  }
}
