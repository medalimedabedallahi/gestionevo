import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StatistiqueService, StatistiqueData } from '../../services/statistique-service';
import { Subject } from 'rxjs';
import { takeUntil, take, finalize } from 'rxjs/operators';

@Component({
  selector: 'app-statistique',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './statistique.html',
  styleUrl: './statistique.css',
})
export class Statistique implements OnInit, OnDestroy {
  stats: StatistiqueData | null = null;
  errorMessage = '';

  // Données pour les graphiques
  prioriteLabels: string[] = [];
  prioriteValues: number[] = [];
  prioriteColors: string[] = ['#2563eb', '#f59e0b', '#10b981', '#ef4444'];

  typeLabels: string[] = [];
  typeValues: number[] = [];

  statusLabels: string[] = [];
  statusValues: number[] = [];

  appLabels: string[] = [];
  appValues: number[] = [];

  deptLabels: string[] = [];
  deptValues: number[] = [];

  private destroy$ = new Subject<void>();

  constructor(private statistiqueService: StatistiqueService) {}

  ngOnInit(): void {
    this.loadStatistiques();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadStatistiques(): void {
    this.errorMessage = '';

    this.statistiqueService.getStatistiques()
      .pipe(
        take(1),
        takeUntil(this.destroy$),
        finalize(() => {})
      )
      .subscribe({
        next: (data) => {
          this.stats = data;
          this.prepareChartData();
        },
        error: () => {
          this.errorMessage = 'Erreur lors du chargement des statistiques. Veuillez réessayer.';
        }
      });
  }

  /**
   * Prépare les données pour les graphiques
   */
  private prepareChartData(): void {
    if (!this.stats) return;

    // Données pour le graphique de priorité
    this.prioriteLabels = Object.keys(this.stats.demandesParPriorite);
    this.prioriteValues = Object.values(this.stats.demandesParPriorite);

    // Données pour le graphique de type
    this.typeLabels = Object.keys(this.stats.demandesParType);
    this.typeValues = Object.values(this.stats.demandesParType);

    // Données pour le graphique de statut
    this.statusLabels = Object.keys(this.stats.demandesParStatut);
    this.statusValues = Object.values(this.stats.demandesParStatut);

    // Données pour le graphique d'application
    this.appLabels = Object.keys(this.stats.demandesParApplication);
    this.appValues = Object.values(this.stats.demandesParApplication);

    // Données pour le graphique de département
    this.deptLabels = Object.keys(this.stats.demandesParDepartement);
    this.deptValues = Object.values(this.stats.demandesParDepartement);
  }

  /**
   * Obtient la valeur maximale d'un tableau de nombres
   */
  getMaxValue(values: number[]): number {
    if (!values || values.length === 0) return 1;
    return Math.max(...values);
  }

  /**
   * Calcule le pourcentage
   */
  getPercentage(value: number): number {
    if (!this.stats || this.stats.totalDemandes === 0) return 0;
    return Math.round((value / this.stats.totalDemandes) * 100);
  }

  /**
   * Obtient la couleur pour une priorité
   */
  getPrioriteColor(priorite: string): string {
    const colorMap: Record<string, string> = {
      'URGENT': '#ef4444',
      'ÉLÉVÉ': '#f59e0b',
      'ÉLEVÉE': '#f59e0b',
      'NORMAL': '#2563eb',
      'NON_URGENT': '#10b981'
    };
    return colorMap[priorite] || '#6b7280';
  }

  /**
   * Obtient la hauteur de la barre pour un graphique vertical
   */
  getBarHeight(value: number, max: number): number {
    if (max === 0) return 0;
    return (value / max) * 100;
  }

  /**
   * Obtient la largeur de la barre pour un graphique horizontal
   */
  getBarWidth(value: number, max: number): number {
    if (max === 0) return 0;
    return (value / max) * 100;
  }

  /**
   * Obtient la couleur pour un statut
   */
  getStatusColor(index: number): string {
    const colors = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
    return colors[index % colors.length];
  }

  /**
   * Calcule les données pour le pie chart de statut
   */
  getPieChartData(): Array<{label: string; value: number; percentage: number; color: string}> {
    return this.statusLabels.map((label, index) => ({
      label,
      value: this.statusValues[index],
      percentage: this.getPercentage(this.statusValues[index]),
      color: this.getStatusColor(index)
    }));
  }

  /**
   * Calcule le total des valeurs de statut
   */
  getStatusTotal(): number {
    return this.statusValues.reduce((a, b) => a + b, 0);
  }

  /**
   * Obtient les points SVG pour le pie chart
   */
  getPiePathData(index: number, total: number): string {
    let currentAngle = 0;
    
    for (let i = 0; i < index; i++) {
      currentAngle += (this.statusValues[i] / total) * 360;
    }
    
    const sliceAngle = (this.statusValues[index] / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;
    
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    
    const x1 = 100 + 80 * Math.cos(startRad);
    const y1 = 100 + 80 * Math.sin(startRad);
    const x2 = 100 + 80 * Math.cos(endRad);
    const y2 = 100 + 80 * Math.sin(endRad);
    
    const largeArc = sliceAngle > 180 ? 1 : 0;
    
    return `M 100 100 L ${x1} ${y1} A 80 80 0 ${largeArc} 1 ${x2} ${y2} Z`;
  }
}
