import type { LocationQueryRaw, RouteRecordRaw } from 'vue-router';

/**
 * Route types derived from route definitions created with `defineRoutes`. Nothing here knows about
 * specific routes: pass the route list as the first type argument, e.g. `RouteTo<typeof routes>`.
 */
export type RouteList = readonly RouteRecordRaw[];

type JoinPath<Prefix extends string, Path extends string> = Path extends `/${string}`
  ? Path
  : Prefix extends ''
    ? Path
    : Path extends ''
      ? Prefix
      : `${Prefix}/${Path}`;

type NamedRoutes<Routes, Prefix extends string = ''> = Routes extends readonly [
  infer Head,
  ...infer Tail,
]
  ? NamedRoute<Head, Prefix> | NamedRoutes<Tail, Prefix>
  : never;

type NamedRoute<Route, Prefix extends string> = Route extends { path: infer Path extends string }
  ? | (Route extends { name: infer Name extends string }
        ? { name: Name; path: JoinPath<Prefix, Path> }
        : never)
    | (Route extends { children: infer Children }
        ? NamedRoutes<Children, JoinPath<Prefix, Path>>
        : never)
  : never;

type Segments<Path extends string> = Path extends `${infer Head}/${infer Tail}`
  ? Head | Segments<Tail>
  : Path;

/** `name(regex)?` or `name?` / `name*` / `name+` -> `[name, modifier]`. */
type SplitParam<Param extends string> = Param extends `${infer Name}(${string})${infer Modifier}`
  ? [Name, Modifier]
  : Param extends `${infer Name}?`
    ? [Name, '?']
    : Param extends `${infer Name}*`
      ? [Name, '*']
      : Param extends `${infer Name}+`
        ? [Name, '+']
        : [Param, ''];

type PathParamEntry<Path extends string> =
  Segments<Path> extends infer Segment
    ? Segment extends `:${infer Param}`
      ? SplitParam<Param>
      : never
    : never;

type RequiredPathParams<Path extends string> = Extract<PathParamEntry<Path>, [string, '' | '+']>[0];
type OptionalPathParams<Path extends string> = Exclude<PathParamEntry<Path>, [string, '' | '+']>[0];

type RouteTable<Routes extends RouteList> = {
  [Route in NamedRoutes<Routes> as Route['name']]: Route['path'];
};

/** Names of all named routes in `Routes`. */
export type RouteName<Routes extends RouteList> = keyof RouteTable<Routes> & string;

/** Names of the routes in `Routes` whose path contains the given param, e.g. `'workspaceId'`. */
export type RouteNamesWithParam<Routes extends RouteList, Param extends string> = {
  [Name in RouteName<Routes>]: Param extends RequiredPathParams<RouteTable<Routes>[Name]>
    ? Name
    : never;
}[RouteName<Routes>];

/**
 * Queries that a route cannot work without. Add an entry to make typed links require it,
 * e.g. `'crm-people': { segmentId: string }`.
 */
export interface RouteRequiredQuery {}

type RequiredQueryOf<Name extends string> = Name extends keyof RouteRequiredQuery
  ? RouteRequiredQuery[Name]
  : never;

type ParamValue = string | number;
type OptionalParamValue = ParamValue | ParamValue[];

/** Params the caller has to pass: path params minus those provided automatically. */
type RequiredParamNames<
  Routes extends RouteList,
  Name extends RouteName<Routes>,
  Provided extends string,
> = Exclude<RequiredPathParams<RouteTable<Routes>[Name]>, Provided>;
type OptionalParamNames<
  Routes extends RouteList,
  Name extends RouteName<Routes>,
  Provided extends string,
> = Exclude<OptionalPathParams<RouteTable<Routes>[Name]>, Provided>;

type ParamsField<
  Routes extends RouteList,
  Name extends RouteName<Routes>,
  Provided extends string,
> = [RequiredParamNames<Routes, Name, Provided>] extends [never]
  ? [OptionalParamNames<Routes, Name, Provided>] extends [never]
    ? { params?: undefined }
    : { params?: Partial<Record<OptionalParamNames<Routes, Name, Provided>, OptionalParamValue>> }
  : {
      params: Record<RequiredParamNames<Routes, Name, Provided>, ParamValue> &
        Partial<Record<OptionalParamNames<Routes, Name, Provided>, OptionalParamValue>>;
    };

type QueryField<Name extends string> = [RequiredQueryOf<Name>] extends [never]
  ? { query?: LocationQueryRaw }
  : { query: RequiredQueryOf<Name> & LocationQueryRaw };

/** Route object for the routes in `Routes`, with the params and queries each one requires. */
export type RouteTarget<
  Routes extends RouteList,
  Provided extends string = never,
  Names extends RouteName<Routes> = RouteName<Routes>,
> = {
  [N in Names]: { name: N; hash?: string } & ParamsField<Routes, N, Provided> & QueryField<N>;
}[Names];

/**
 * A bare name for routes that need nothing else, or a route object when params or queries are
 * involved. `Provided` lists params filled in by the caller's helper (e.g. `workspaceId`), so they
 * are not required here. `Names` narrows the accepted routes.
 */
export type RouteTo<
  Routes extends RouteList,
  Provided extends string = never,
  Names extends RouteName<Routes> = RouteName<Routes>,
> = {
  [N in Names]:
    | RouteTarget<Routes, Provided, N>
    | ([RequiredParamNames<Routes, N, Provided> | RequiredQueryOf<N>] extends [never] ? N : never);
}[Names];

/** Routes that can be linked by name alone (no params or required queries). */
export type SimpleRouteName<
  Routes extends RouteList,
  Provided extends string = never,
  Names extends RouteName<Routes> = RouteName<Routes>,
> = Extract<RouteTo<Routes, Provided, Names>, string>;
