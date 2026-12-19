import { UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import classes from './ShowAll.module.css';

/**
 * The quiet line under a long list cut at its first rows (`useFirstRows`, I-057): *Show all 13*, then *Show less*.
 * `listTitleId` is the list's heading, which tells a screen reader whose rows they are.
 */
export function ShowAll({
  count,
  all,
  listTitleId,
  onChange,
}: {
  count: number;
  all: boolean;
  listTitleId: string;
  onChange: (all: boolean) => void;
}) {
  const { t } = useTranslation();
  const line = useRef<HTMLButtonElement>(null);
  const wasAll = useRef(all);
  // Show less moves the line up by all the rows it hides: it stays on screen
  useEffect(() => {
    if (wasAll.current && !all) line.current?.scrollIntoView({ block: 'nearest' });
    wasAll.current = all;
  }, [all]);
  const Chevron = all ? IconChevronUp : IconChevronDown;
  return (
    <UnstyledButton
      ref={line}
      className={classes.line}
      aria-expanded={all}
      aria-describedby={listTitleId}
      onClick={() => {
        onChange(!all);
      }}
    >
      <Chevron size={16} stroke={1.7} aria-hidden />
      {all ? t('common.showLess') : t('common.showAll', { total: count })}
    </UnstyledButton>
  );
}
