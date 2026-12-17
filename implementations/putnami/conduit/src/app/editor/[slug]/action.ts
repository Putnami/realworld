import { action } from '@putnami/web';
import { submitEditor } from '../../../server/editor';

export default action((ctx) => submitEditor(ctx, ctx.params['slug']));
