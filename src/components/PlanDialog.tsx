import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import { formatBytes, plans, type Plan, type PlanId } from '../utils/plans';

interface Props {
  current: PlanId;
}

// Paid plans are listed ahead of checkout, so only the current plan is marked and nothing is sold.
const PlanDialog = forwardRef<HTMLDialogElement, Props>(function PlanDialog({ current }, ref) {
  const { t, i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.resolvedLanguage);
  const limit = (value: Plan['prompts']) =>
    typeof value === 'number' ? format.format(value) : t(value);
  const close = () => (typeof ref === 'object' ? ref?.current?.close() : undefined);

  return (
    <dialog ref={ref} className="save-style-dialog plan-dialog" aria-labelledby="plan-title">
      <header className="panel-heading">
        <h2 id="plan-title">{t('Choose a plan')}</h2>
        <button className="icon-button close-button" aria-label={t('Close')} onClick={close}>
          <Icon name="close" size="24" className="w200" />
        </button>
      </header>
      <p className="plan-note">{t('Paid plans are coming soon. Prices may change.')}</p>
      <ul className="plan-list">
        {plans.map((plan) => {
          const selected = plan.id === current;
          return (
            <li key={plan.id} className="plan-card" aria-current={selected || undefined}>
              <header>
                <h3>{plan.name}</h3>
                {selected && (
                  <span className="plan-check" role="img" aria-label={t('Current plan')}>
                    <Icon name="check_circle" size="24" className="fill" />
                  </span>
                )}
              </header>
              <p className="plan-price">
                {t('{{price}} / month', { price: `$${plan.monthlyPrice}` })}
              </p>
              <dl>
                <div>
                  <dt>{t('Image storage')}</dt>
                  <dd>{formatBytes(plan.storage, i18n.resolvedLanguage)}</dd>
                </div>
                <div>
                  <dt>{t('Saved prompts')}</dt>
                  <dd>{limit(plan.prompts)}</dd>
                </div>
                <div>
                  <dt>{t('Sharing')}</dt>
                  <dd>{t(plan.sharing)}</dd>
                </div>
                <div>
                  <dt>{t('Image quality')}</dt>
                  <dd>{t(plan.quality)}</dd>
                </div>
                <div>
                  <dt>{t('Custom builder categories')}</dt>
                  <dd>{t(plan.customCategories ? 'Included' : 'Not included')}</dd>
                </div>
              </dl>
              <button className={selected ? 'secondary' : 'primary'} type="button" disabled>
                {t(selected ? 'Current plan' : 'Coming soon')}
              </button>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
});

export default PlanDialog;
