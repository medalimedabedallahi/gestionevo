import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { DemandeService } from '../../../demande/services/demande-service';
import { Demande } from '../../../demande/models/demande';
import { AuthService } from '../../../../core/service/auth.service';
import { finalize } from 'rxjs/operators';


interface DashboardStats {
  total: number;
  enCours: number;
  terminees: number;
  enAttente: number;
  rejetees: number;
  completionRate: number;
}

@Component({
  selector: 'app-dashboard-component',
  standalone: true,
  imports: [CommonModule, RouterModule, DatePipe],
  templateUrl: './dashboard-component.html',
  styleUrl: './dashboard-component.css',
})
export class DashboardComponent implements OnInit {
  stats: DashboardStats = {
    total: 0,
    enCours: 0,
    terminees: 0,
    enAttente: 0,
    rejetees: 0,
    completionRate: 0
  };

  recentDemandes: Demande[] = [];
  allDemandes: Demande[] = [];
  loadError: string | null = null;
  userName = '';
  currentDate = new Date();
  isLoading = false;

  constructor(
    private demandeService: DemandeService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.userName = this.authService.getConnectedUserFullName() || 'Utilisateur';
    this.loadDashboardData();
  }

  loadDashboardData(): void {
    this.loadError = null;
    this.isLoading = true;
    this.demandeService
      .getDemandesList()
      .pipe(finalize(() => { this.isLoading = false; }))
      .subscribe({
        next: (demandes: Demande[]) => {
          this.allDemandes = demandes || [];
          this.calculateStats(this.allDemandes);
          this.recentDemandes = [...this.allDemandes]
            .sort((a, b) => new Date(b.datecreate || 0).getTime() - new Date(a.datecreate || 0).getTime())
            .slice(0, 5);
        },
        error: (err: any) => {
          console.error('Erreur lors du chargement du dashboard:', err);
          this.allDemandes = [];
          this.recentDemandes = [];
          this.calculateStats([]);
          this.loadError = err?.message || 'Impossible de charger les données du tableau de bord.';
        }
      });
  }

  getDescriptionPreview(demande: Demande, maxLen: number = 70): string {
    const desc = demande?.description ?? '';
    if (desc.length <= maxLen) return desc;
    return desc.substring(0, maxLen) + '...';
  }
  
  calculateStats(demandes: Demande[]): void {
    const norm = (s: string) => (s || '').toString().toUpperCase().replace(/\s+/g, '_');
    this.stats.total = demandes.length;
    const getStatus = (d: Demande) =>
      (d.statutfinal != null && d.statutfinal !== '') ? d.statutfinal : (d.statut ?? '');

    // Terminées / résolues
    this.stats.terminees = demandes.filter(d => {
      const s = norm(getStatus(d));
      return s === 'DONE' || s.includes('TERMIN') || s.includes('RÉSOLU') || s.includes('RESOLU');
    }).length;

    // Rejetées
    this.stats.rejetees = demandes.filter(d => {
      const s = norm(getStatus(d));
      return s.includes('REJET') || s === 'REJECTED';
    }).length;

    // En cours / en attente
    this.stats.enCours = demandes.filter(d => getStatus(d).toLowerCase().includes('cours')).length;
    this.stats.enAttente = demandes.filter(d => getStatus(d).toLowerCase().includes('attent')).length;
    this.stats.completionRate = this.stats.total > 0 ? Math.round((this.stats.terminees / this.stats.total) * 100) : 0;
  }

  /** Statut affiché : statutfinal si défini, sinon statut */
  getDisplayStatus(d: Demande): string {
    return (d.statutfinal != null && d.statutfinal !== '') ? d.statutfinal : (d.statut ?? '');
  }

  getStatusClass(statut: string): string {
    if (!statut) return 'badge-default';
    const normalized = statut.toLowerCase().replace(/\s+/g, '_').replace(/-/g, '_');
    return `badge-status-${normalized}`;
  }

  getStatusLabel(statut: string): string {
    const labelMap: Record<string, string> = {
      'EN_COURS_DE_TRAITEMENT_SI': 'En cours',
      'CREE': 'Créé', 'CREATED': 'Créé',
      'TERMINE': 'Terminé', 'DONE': 'Terminé',
      'RESOLU': 'Résolu', 'RÉSOLU': 'Résolu',
      'EN_ATTENTE': 'En attente'
    };
    return labelMap[statut?.toUpperCase()] || statut || 'Inconnu';
  }

  getCompletionPercentage(): number {
    return this.stats.completionRate;
  }

  getDemandsByPriority(): Record<string, number> {
    const priorityMap: Record<string, number> = {};
    this.allDemandes.forEach(d => {
      const priority = d.niveaupriorite || 'Non défini';
      priorityMap[priority] = (priorityMap[priority] || 0) + 1;
    });
    return priorityMap;
  }

  getTopApplications(): Array<{app: string, count: number}> {
    const appMap: Record<string, number> = {};
    this.allDemandes.forEach(d => {
      const app = d.application || 'Non définie';
      appMap[app] = (appMap[app] || 0) + 1;
    });
    return Object.entries(appMap)
      .map(([app, count]) => ({ app, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  }

  trackByDemandeId(_: number, d: Demande): number {
    return d.id;
  }

  trackByApp(_: number, item: { app: string; count: number }): string {
    return item.app;
  }
}
