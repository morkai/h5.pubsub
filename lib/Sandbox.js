'use strict';

module.exports = Sandbox;

/**
 * @constructor
 * @implements {Broker}
 * @param {Broker} broker
 */
function Sandbox(broker)
{
  /**
   * @private
   * @type {Broker}
   */
  this.broker = broker;

  /**
   * @private
   * @type {Object.<string, Subscription>}
   */
  this.subscriptions = {};

  /**
   * @private
   * @type {function(Subscription)}
   */
  this.removeSubscription = this.removeSubscription.bind(this);
}

Sandbox.prototype.destroy = function()
{
  var subscriptions = this.subscriptions;

  if (subscriptions !== null)
  {
    Object.keys(subscriptions).forEach(function(id)
    {
      subscriptions[id].cancel();
    });
  }

  this.subscriptions = null;
  this.broker = null;
};

/**
 * @returns {Sandbox}
 */
Sandbox.prototype.sandbox = function()
{
  return new Sandbox(this);
};

/**
 * @param {string} topic
 * @param {*} [message]
 * @param {object} [meta]
 * @returns {Sandbox}
 */
Sandbox.prototype.publish = function(topic, message, meta)
{
  this.broker.publish(topic, message, meta);

  return this;
};

/**
 * @param {string} topic
 * @param {function(string, *, object)} [onMessage]
 * @returns {Subscription}
 */
Sandbox.prototype.subscribe = function(topic, onMessage)
{
  var subscription = this.broker.subscribe(topic, onMessage);

  subscription.on('cancel', this.removeSubscription);

  this.subscriptions[subscription.getId()] = subscription;

  return subscription;
};

/**
 * @param {string} [topic]
 * @returns {Sandbox}
 */
Sandbox.prototype.unsubscribe = function(topic)
{
  var ids;
  var subscriptions = this.subscriptions;

  if (topic === undefined)
  {
    ids = Object.keys(subscriptions);
  }
  else
  {
    ids = [];

    var subscriptionIds = Object.keys(subscriptions);

    for (var i = 0, l = subscriptionIds.length; i < l; ++i)
    {
      var id = subscriptionIds[i];

      if (subscriptions[id].getTopic() === topic)
      {
        ids.push(id);
      }
    }
  }

  for (var j = 0, m = ids.length; j < m; ++j)
  {
    subscriptions[ids[j]].cancel();
  }

  return this;
};

/**
 * @private
 * @param {Subscription} subscription
 */
Sandbox.prototype.removeSubscription = function(subscription)
{
  delete this.subscriptions[subscription.getId()];
};
