export type DeletionResult = 'login' | 'confirm' | 'pending' | 'received' | 'error';
export function queueAccountDeletion(input: {
  form: FormData;
  user: { id: string } | null;
  find(id: string): Promise<boolean>;
  write(id: string): Promise<void>;
}): Promise<DeletionResult>;
