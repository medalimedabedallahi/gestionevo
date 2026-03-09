import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // Exclure la route d'authentification (pas besoin de token pour se connecter)
    // Vérifier l'URL complète ou relative pour la route d'authentification
    const url = request.url.toLowerCase();
    const isAuthRequest = url.includes('/authentification') || 
                         url.includes('/api/evolution/authentification') ||
                         url.includes('/login');

    if (isAuthRequest) {
      // Pour la route d'authentification, ne pas ajouter de token
      return next.handle(request);
    }

    // Récupérer le token depuis le localStorage
    const token = localStorage.getItem('auth_token');

    // Si le token existe et n'est pas vide, l'ajouter dans l'en-tête Authorization
    if (token && token.trim().length > 0) {
      // Vérifier si la requête a déjà un en-tête Authorization
      // Si oui, ne pas le remplacer (permet de surcharger si nécessaire)
      if (request.headers.has('Authorization')) {
        return next.handle(request);
      }

      // Cloner la requête et ajouter l'en-tête Authorization avec le format Bearer
      const clonedRequest = request.clone({
        setHeaders: {
          Authorization: `Bearer ${token.trim()}`
        }
      });
      return next.handle(clonedRequest);
    }

    // Si pas de token, continuer avec la requête originale
    // (cela permet aux requêtes publiques de fonctionner même sans token)
    return next.handle(request);
  }
}
