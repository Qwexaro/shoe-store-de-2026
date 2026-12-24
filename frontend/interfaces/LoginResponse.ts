export interface LoginResponse {
  id: number;
  surname: string;
  name: string;
  patronymic: string | null;
  role: string;
  token: string;
}