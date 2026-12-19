import { Children, type ComponentProps, isValidElement, type ReactNode } from 'react';
import Markdown, { type Components, defaultUrlTransform, type Options } from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { MarkdownViewRoot } from './markdown-view.styled';

export type MarkdownViewProps = {
  children: string;
  remarkPlugins?: Options['remarkPlugins'];
  components?: Components;
  urlTransform?: (url: string) => string;
  className?: string;
  id?: string;
};

export const defaultMarkdownUrlTransform = defaultUrlTransform;

type ElementProps<Tag extends 'a' | 'img' | 'li' | 'th'> = ComponentProps<Tag> & { node?: unknown };

const externalLink = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

export function isExternalHref(href: string | undefined): boolean {
  return Boolean(href && externalLink.test(href));
}

export type MarkdownLinkProps = ElementProps<'a'>;

export function MarkdownLink({ node: _node, href, children, ...props }: MarkdownLinkProps) {
  const isExternal = isExternalHref(href);

  return (
    <a href={href} {...(isExternal ? { target: '_blank', rel: 'noreferrer noopener' } : {})} {...props}>
      {children}
    </a>
  );
}

function isNestedList(child: ReactNode): boolean {
  return isValidElement(child) && (child.type === 'ul' || child.type === 'ol');
}

function MarkdownListItem({ node: _node, className, children, ...props }: ElementProps<'li'>) {
  if (!className?.includes('task-list-item')) {
    return (
      <li className={className} {...props}>
        {children}
      </li>
    );
  }

  const items = Children.toArray(children);

  return (
    <li className={className} {...props}>
      <label>{items.filter((child) => !isNestedList(child))}</label>
      {items.filter(isNestedList)}
    </li>
  );
}

function MarkdownHeaderCell({ node: _node, children, ...props }: ElementProps<'th'>) {
  return Children.count(children) === 0 ? <td {...props} /> : <th {...props}>{children}</th>;
}

function MarkdownImage({ node: _node, src, alt, ...props }: ElementProps<'img'>) {
  return <img src={src || undefined} alt={alt} {...props} />;
}

const defaultComponents: Components = {
  a: MarkdownLink,
  img: MarkdownImage,
  li: MarkdownListItem,
  th: MarkdownHeaderCell,
};

export function MarkdownView({ children, remarkPlugins, components, urlTransform, className, id }: MarkdownViewProps) {
  return (
    <MarkdownViewRoot className={className} id={id}>
      <Markdown
        remarkPlugins={[remarkGfm, ...(remarkPlugins ?? [])]}
        components={{ ...defaultComponents, ...components }}
        urlTransform={urlTransform}
        skipHtml
      >
        {children}
      </Markdown>
    </MarkdownViewRoot>
  );
}
