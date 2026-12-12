/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
/**
 * Application-wide constants
 */

// System Configuration Defaults
export const DEFAULT_ANNOUNCEMENT_DELAY = 3
export const DEFAULT_SYSTEM_NAME = 'STA1N API'
export const DEFAULT_LOGO = '/logo.png?v=cookie-811faa03'

export function getSystemLogo(url?: string) {
  const value = url?.trim()
  return !value || /^\/(?:logo\.png|favicon\.ico)(?:[?#]|$)/i.test(value)
    ? DEFAULT_LOGO
    : value
}

export function getSystemDisplayName(name?: string): string {
  const value = name?.trim()
  return !value || /^new\s*api$/i.test(value) ? DEFAULT_SYSTEM_NAME : value
}

// LocalStorage Keys
export const STORAGE_KEYS = {
  SYSTEM_NAME: 'system_name',
  LOGO: 'logo',
  FOOTER_HTML: 'footer_html',
} as const
