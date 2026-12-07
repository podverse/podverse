'use client';

import { FaMagnifyingGlass } from 'react-icons/fa6';

import type { TextInputProps } from '../TextInput/TextInput';
import { TextInput } from '../TextInput/TextInput';

export type ListSearchInputProps = Omit<TextInputProps, 'leadingIcon'>;

/** Directory search on top of `TextInput`: a leading search icon in the placeholder color. */
export function ListSearchInput(props: ListSearchInputProps) {
  return <TextInput {...props} leadingIcon={<FaMagnifyingGlass aria-hidden />} />;
}
