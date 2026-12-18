export async function queueAccountDeletion({ form, user, find, write }) {
  if (!user?.id) return 'login';
  if (form.get('confirm') !== 'yes') return 'confirm';
  try {
    if (await find(user.id)) return 'pending';
    await write(user.id);
    return 'received';
  } catch {
    return 'error';
  }
}
