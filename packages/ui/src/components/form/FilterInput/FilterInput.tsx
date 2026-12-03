'use client';

import { FaFilter } from 'react-icons/fa6';

import type { TextInputProps } from '../TextInput/TextInput';
import { TextInput } from '../TextInput/TextInput';

export type FilterInputProps = Omit<TextInputProps, 'leadingIcon'>;

/** List filter on top of `TextInput`: a leading filter mark in the placeholder color. */
export function FilterInput(props: FilterInputProps) {
  return <TextInput {...props} leadingIcon={<FaFilter aria-hidden />} />;
}
