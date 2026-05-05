export type Subscriber = {
  __typename: 'Subscriber';
  id: string;
};

export type SubscriptionPlan = {
  __typename: 'SubscriptionPlan';
  tier: string;
  subscribers: Subscriber[];
};

export type Viewer = {
  __typename: 'Viewer';
  id: string;
  name: string;
  subscription: SubscriptionPlan;
};

export type GetViewerPlanData = {
  viewer: Viewer;
};

export type GetViewerPlanVars = {
  viewerId: string;
};
