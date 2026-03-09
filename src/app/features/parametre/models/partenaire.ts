export interface Partenaire {
  id: number;
  nom: string;
  type?: string;
  emailContact: string;
  webhookUrl?: string;
  actif: boolean;
}

export interface CreatePartenaireRequest {
  nom: string;
  type?: string;
  emailContact: string;
  webhookUrl?: string;
  actif: boolean;
}
