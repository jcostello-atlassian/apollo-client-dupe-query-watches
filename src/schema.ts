import {
  GraphQLSchema,
  GraphQLObjectType,
  GraphQLID,
  GraphQLString,
  GraphQLList,
  GraphQLNonNull,
} from 'graphql';


const SubscriberType = new GraphQLObjectType({
  name: 'Subscriber',
  fields: {
    id: { type: new GraphQLNonNull(GraphQLID) },
    name: { type: new GraphQLNonNull(GraphQLString) },
  },
});

const SubscriptionPlanType = new GraphQLObjectType({
  name: 'SubscriptionPlan',
  fields: () => ({
    tier: { type: new GraphQLNonNull(GraphQLString) },
    subscribers: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(SubscriberType))),
      resolve: (src: { subscriberCount: number }) => {
        const out = new Array(src.subscriberCount);
        for (let i = 0; i < src.subscriberCount; i++) {
          out[i] = { id: `sub-${i}`, name: Math.random() };
        }
        return out;
      },
    },
  }),
});

const ViewerType = new GraphQLObjectType({
  name: 'Viewer',
  fields: () => ({
    id: { type: new GraphQLNonNull(GraphQLID) },
    name: { type: new GraphQLNonNull(GraphQLString) },
    subscription: {
      type: new GraphQLNonNull(SubscriptionPlanType),
      resolve: (src: { id: string; subscriberCount: number }) => ({
        tier: 'pro',
        subscriberCount: src.subscriberCount,
      }),
    },
  }),
});

let currentSubscriberCount = 5000;
export function setSubscriberCount(n: number) {
  currentSubscriberCount = Math.max(0, Math.floor(n));
}
export function getSubscriberCount(): number {
  return currentSubscriberCount;
}

const QueryType = new GraphQLObjectType({
  name: 'Query',
  fields: {
    viewer: {
      type: new GraphQLNonNull(ViewerType),
      args: {
        id: { type: new GraphQLNonNull(GraphQLID) },
      },
      resolve: (_src, { id }: { id: string }) => ({
        id,
        name: `Viewer ${id}`,
        subscriberCount: currentSubscriberCount,
      }),
    },
  },
});

export const schema = new GraphQLSchema({ query: QueryType });
