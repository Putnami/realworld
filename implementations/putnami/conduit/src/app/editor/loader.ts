import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerOf } from '../../auth/viewer';

export default loader((ctx) => (viewerOf(ctx) ? { ok: true } : redirect('/login', 303)));
