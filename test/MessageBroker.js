/*jshint maxlen:999,maxstatements:999*/
/*global describe:false,it:false*/

'use strict';

require('should');

var LIB_DIR = process.env.LIB_FOR_TESTS_DIR || '../lib';
var MessageBroker = require(LIB_DIR + '/MessageBroker');
var Subscription = require(LIB_DIR + '/Subscription');
var Sandbox = require(LIB_DIR + '/Sandbox');

describe("MessageBroker", function()
{
  it("should emit an empty topic event if the last subscription of the specific topic was canceled", function()
  {
    var mb = new MessageBroker();
    var emptyTopicCalls = 0;

    mb.on('empty topic', function() { ++emptyTopicCalls; });

    var sub1 = mb.subscribe('a');
    var sub2 = mb.subscribe('a');

    sub1.cancel();
    sub2.cancel();

    emptyTopicCalls.should.equal(1);
    mb.count().should.eql({});
  });

  it("should emit a cancel event if any added subscription was cancelled", function()
  {
    var mb = new MessageBroker();
    var cancelCalls = 0;

    mb.on('cancel', function() { ++cancelCalls; });

    var sub1 = mb.subscribe('a');
    mb.subscribe('a');

    sub1.cancel();

    cancelCalls.should.equal(1);
    mb.count().should.eql({'a': 1});
  });

  it("should pass the cancelled subscription as a first argument to the cancel event", function()
  {
    var mb = new MessageBroker();
    var actualSubscription = {};

    mb.on('cancel', function(subscription)
    {
      actualSubscription = subscription;
    });

    var expectedSubscription = mb.subscribe('a');

    expectedSubscription.cancel();

    actualSubscription.should.equal(expectedSubscription);
    mb.count().should.eql({});
  });

  describe("subscribe", function()
  {
    it("should allow adding a subscription without a message callback", function()
    {
      var mb = new MessageBroker();

      function subscribe()
      {
        mb.subscribe('a');
      }

      subscribe.should.not.throw();
      mb.count().should.eql({'a': 1});
    });

    it("should add a subscription to the specified topic", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;
      var cb = function() { ++cbCalls; };

      mb.subscribe('a', cb);
      mb.publish('a');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a': 1});
    });

    it("should add a subscription to the specified level 2 topic", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;
      var cb = function() { ++cbCalls; };

      mb.subscribe('a.b', cb);
      mb.publish('a.b');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a.b': 1});
    });

    it("should add a subscription to the specified multi-level topic", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;
      var cb = function() { ++cbCalls; };

      mb.subscribe('a.b.c.d.e.f', cb);
      mb.publish('a.b.c.d.e.f');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a.b.c.d.e.f': 1});
    });

    it("should return an added subscription", function()
    {
      var mb = new MessageBroker();

      var sub = mb.subscribe('a');

      sub.should.an.instanceOf(Subscription);
      mb.count().should.eql({'a': 1});
    });

    it("should emit a new topic event if it is the first subscription to the topic", function()
    {
      var mb = new MessageBroker();
      var newTopicCalls = 0;

      mb.on('new topic', function() { ++newTopicCalls; });

      mb.subscribe('a');
      mb.subscribe('a');

      newTopicCalls.should.equal(1);
      mb.count().should.eql({'a': 2});
    });

    it("should emit a subscribe event for each new subscription", function()
    {
      var mb = new MessageBroker();
      var subscribeCalls = 0;

      mb.on('subscribe', function() { ++subscribeCalls; });

      mb.subscribe('a');
      mb.subscribe('a');

      subscribeCalls.should.equal(2);
      mb.count().should.eql({'a': 2});
    });

    it("should add subscriptions from within callbacks", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('a', function()
      {
        mb.subscribe('b', function() { ++cbCalls; });
      });
      mb.publish('a');
      mb.publish('b');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a': 1, 'b': 1});
    });

    it("should assign different IDs to subscriptions of the same topic", function()
    {
      var mb = new MessageBroker();

      var sub1Id = mb.subscribe('a').getId();
      var sub2Id = mb.subscribe('a').getId();

      sub1Id.should.not.equal(sub2Id);
      mb.count().should.eql({'a': 2});
    });

    it("should assign different IDs to subscriptions of different topics", function()
    {
      var mb = new MessageBroker();

      var sub1Id = mb.subscribe('a').getId();
      var sub2Id = mb.subscribe('b').getId();

      sub1Id.should.not.equal(sub2Id);
      mb.count().should.eql({'a': 1, 'b': 1});
    });

    it("should allow ANY as the only topic part", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('*', function() { ++cbCalls; });
      mb.publish('a');
      mb.publish('b');
      mb.publish('a.b');

      cbCalls.should.equal(2);
      mb.count().should.eql({'*': 1});
    });

    it("should allow ANY as the first topic part", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('*.b', function() { ++cbCalls; });
      mb.publish('a.b');
      mb.publish('b.b');
      mb.publish('a');
      mb.publish('a.a');

      cbCalls.should.equal(2);
      mb.count().should.eql({'*.b': 1});
    });

    it("should allow ANY as the last topic part", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('a.*', function() { ++cbCalls; });
      mb.publish('a.b');
      mb.publish('a.a');
      mb.publish('a');
      mb.publish('a.b.c');

      cbCalls.should.equal(2);
      mb.count().should.eql({'a.*': 1});
    });

    it("should allow ANY as the middle topic part", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('a.*.c', function() { ++cbCalls; });
      mb.publish('a.1.c');
      mb.publish('a.2.c');
      mb.publish('a');
      mb.publish('a.b');

      cbCalls.should.equal(2);
      mb.count().should.eql({'a.*.c': 1});
    });

    it("should allow multiple ANY topic parts", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('*.b.*.c.*', function() { ++cbCalls; });
      mb.publish('1.b.2.c.3');
      mb.publish('2.b.3.c.4');
      mb.publish('a');
      mb.publish('a.b.c.d.e');

      cbCalls.should.equal(2);
      mb.count().should.eql({'*.b.*.c.*': 1});
    });

    it("should allow ALL as the only topic part", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('**', function() { ++cbCalls; });
      mb.publish('a');
      mb.publish('a.b');
      mb.publish('a.b.c');

      cbCalls.should.equal(3);
      mb.count().should.eql({'**': 1});
    });

    it("should allow ALL as the last topic part", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('a.b.**', function() { ++cbCalls; });
      mb.publish('a');
      mb.publish('a.b');
      mb.publish('a.b.c');
      mb.publish('a.b.c.d');

      cbCalls.should.equal(3);
      mb.count().should.eql({'a.b.**': 1});
    });

    it("should throw an Error if the specified topic is invalid", function()
    {
      var mb = new MessageBroker();

      mb.subscribe.bind(mb, '').should.throw();
      mb.subscribe.bind(mb, '.').should.throw();
      mb.subscribe.bind(mb, '..').should.throw();
      mb.count().should.eql({});
    });

    it("should throw an Error if the specified topic is not a string", function()
    {
      var mb = new MessageBroker();

      mb.subscribe.bind(mb, null).should.throw(/^Invalid subscription topic/);
      mb.subscribe.bind(mb, 123).should.throw(/^Invalid subscription topic/);
      mb.subscribe.bind(mb, ['a']).should.throw(/^Invalid subscription topic/);
      mb.subscribe.bind(mb, {toString: 1}).should.throw(/^Invalid subscription topic/);
      mb.count().should.eql({});
    });
  });

  describe("unsubscribe", function()
  {
    it("should do nothing if there are no subscriptions to the specified topic", function()
    {
      var mb = new MessageBroker();

      mb.unsubscribe('a');
      mb.count().should.eql({});
    });

    it("should remove the single subscription matching the specified topic", function()
    {
      var mb = new MessageBroker();
      var expectedSub;
      var actualSub = {};

      mb.on('cancel', function(sub) { actualSub = sub; });

      expectedSub = mb.subscribe('a');
      mb.unsubscribe('a');

      actualSub.should.equal(expectedSub);
      mb.count().should.eql({});
    });

    it("should remove all subscriptions matching the specified topic", function()
    {
      var mb = new MessageBroker();
      var expectedSubs = [];
      var actualSubs = [];

      mb.on('cancel', function(sub) { actualSubs.push(sub); });

      expectedSubs.push(
        mb.subscribe('a'),
        mb.subscribe('a'),
        mb.subscribe('a')
      );
      mb.unsubscribe('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({});
    });

    it("should only remove subscriptions matching the specified topic", function()
    {
      var mb = new MessageBroker();
      var expectedSubs = [];
      var actualSubs = [];

      mb.on('cancel', function(sub) { actualSubs.push(sub); });

      expectedSubs.push(mb.subscribe('a'));
      expectedSubs.push(mb.subscribe('a'));
      mb.subscribe('b');
      mb.subscribe('c');
      mb.unsubscribe('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'b': 1, 'c': 1});
    });

    it("should remove subscriptions with multi-level topics", function()
    {
      var mb = new MessageBroker();
      var expectedSubs = [];
      var actualSubs = [];

      mb.on('cancel', function(sub) { actualSubs.push(sub); });

      expectedSubs.push(mb.subscribe('a.b'));
      expectedSubs.push(mb.subscribe('a.b'));
      expectedSubs.push(mb.subscribe('a.b.c'));
      mb.subscribe('b.c');
      mb.subscribe('c.d.e');
      mb.unsubscribe('a.b');
      mb.unsubscribe('a.b.c');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'b.c': 1, 'c.d.e': 1});
    });

    it("should return self", function()
    {
      var mb = new MessageBroker();

      mb.unsubscribe('a').should.equal(mb);
      mb.count().should.eql({});
    });

    it("should throw an Error if the specified topic is invalid", function()
    {
      var mb = new MessageBroker();

      mb.unsubscribe.bind(mb, '').should.throw();
      mb.unsubscribe.bind(mb, '.').should.throw();
      mb.unsubscribe.bind(mb, '..').should.throw();
      mb.count().should.eql({});
    });

    it("should throw an Error if the specified topic is not a string", function()
    {
      var mb = new MessageBroker();

      mb.unsubscribe.bind(mb, null).should.throw(/^Invalid subscription topic/);
      mb.unsubscribe.bind(mb, 123).should.throw(/^Invalid subscription topic/);
      mb.count().should.eql({});
    });

    it("should allow new subscriptions and messages after all subscriptions were removed", function()
    {
      var mb = new MessageBroker();
      var calls = [];
      var sub1;

      mb.subscribe('a');
      mb.unsubscribe();

      sub1 = mb.subscribe('a', function() { calls.push(1); sub1.cancel(); });
      mb.subscribe('a', function() { calls.push(2); });
      mb.publish('a');
      mb.publish('a');

      calls.should.eql([1, 2, 2]);
      mb.count().should.eql({'a': 1});
    });
  });

  describe("publish", function()
  {
    it("should return self", function()
    {
      var mb = new MessageBroker();

      mb.publish('a').should.equal(mb);
      mb.count().should.eql({});
    });

    it("should invoke a callback for a single subscription matching the specified topic", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('a', function() { ++cbCalls; });
      mb.publish('a');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a': 1});
    });

    it("should invoke callbacks for multiple subscriptions matching the specified topic", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;
      var cb = function() { ++cbCalls; };

      mb.subscribe('a', cb);
      mb.subscribe('a', cb);
      mb.subscribe('a', cb);
      mb.publish('a');

      cbCalls.should.equal(3);
      mb.count().should.eql({'a': 3});
    });

    it("should pass the specified message to a callback as the first argument", function()
    {
      var mb = new MessageBroker();
      var expectedMessage = {expected: 'message'};
      var actualMessage = {actual: 'message'};

      mb.subscribe('a', function(message)
      {
        actualMessage = message;
      });
      mb.publish('a', expectedMessage);

      actualMessage.should.equal(expectedMessage);
      mb.count().should.eql({'a': 1});
    });

    it("should pass the specified topic to a callback as the second argument", function()
    {
      var mb = new MessageBroker();
      var expectedTopic = 'foo';
      var actualTopic = '';

      mb.subscribe(expectedTopic, function(_, topic)
      {
        actualTopic = topic;
      });
      mb.publish(expectedTopic);

      actualTopic.should.equal(expectedTopic);
      mb.count().should.eql({'foo': 1});
    });

    it("should pass a meta object to a callback as the third argument", function()
    {
      var mb = new MessageBroker();
      var expectedMeta = {foo: 'bar'};
      var actualMeta = {};

      mb.subscribe('a', function(message, topic, meta)
      {
        actualMeta = meta;
      });
      mb.publish('a', null, expectedMeta);

      actualMeta.should.equal(expectedMeta);
      mb.count().should.eql({'a': 1});
    });

    it("should pass a subscription to a callback as the fourth argument", function()
    {
      var mb = new MessageBroker();
      var actualSubscription = {};

      var expectedSubscription = mb.subscribe('a', function(message, topic, meta, subscription)
      {
        actualSubscription = subscription;
      });
      mb.publish('a');

      actualSubscription.should.equal(expectedSubscription);
      mb.count().should.eql({'a': 1});
    });

    it("should emit a message event with the same arguments", function()
    {
      var mb = new MessageBroker();
      var expectedTopic = 'EXPECTED_TOPIC';
      var expectedMessage = {expected: 'message'};
      var expectedMeta = {expected: 'meta'};
      var actualTopic = 'ACTUAL_TOPIC';
      var actualMessage = {actual: 'message'};
      var actualMeta = {actual: 'meta'};

      mb.on('message', function(topic, message, meta)
      {
        actualTopic = topic;
        actualMessage = message;
        actualMeta = meta;
      });
      mb.publish(expectedTopic, expectedMessage, expectedMeta);

      actualTopic.should.equal(expectedTopic);
      actualMessage.should.equal(expectedMessage);
      actualMeta.should.equal(expectedMeta);
      mb.count().should.eql({});
    });

    it("should emit a message event for each published message", function()
    {
      var mb = new MessageBroker();
      var messageCalls = 0;

      mb.on('message', function() { ++messageCalls; });
      mb.publish('a');
      mb.publish('a');
      mb.publish('b');
      mb.publish('c');

      messageCalls.should.equal(4);
      mb.count().should.eql({});
    });
    
    it("should invoke a callback matching the subscription's filter", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('a')
        .setFilter(function(message)
        {
          return typeof message === 'object'
            && message !== null
            && message.hello === 'world';
        })
        .on('message', function() { ++cbCalls; });

      mb.publish('a', {hello: 'world'});

      cbCalls.should.equal(1);
      mb.count().should.eql({'a': 1});
    });

    it("should not invoke a callback not matching the subscription's filter", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('a')
        .setFilter(function(message)
        {
          return typeof message === 'object'
            && message !== null
            && message.hello === 'NOPE';
        })
        .on('message', function() { ++cbCalls; });

      mb.publish('a', {hello: 'world'});

      cbCalls.should.equal(0);
      mb.count().should.eql({'a': 1});
    });

    it("should invoke a callback only the limited amount of times", function()
    {
      var mb = new MessageBroker();
      var cbCalls = 0;

      mb.subscribe('a')
        .setLimit(2)
        .on('message', function() { ++cbCalls; });

      mb.publish('a');
      mb.publish('a');
      mb.publish('a');

      cbCalls.should.equal(2);
      mb.count().should.eql({});
    });

    it("should emit a cancel event after a subscription reached its message limit", function()
    {
      var mb = new MessageBroker();
      var cancelCalls = 0;

      mb.on('cancel', function() { ++cancelCalls; });
      mb.subscribe('a').setLimit(1);
      mb.publish('a');

      cancelCalls.should.equal(1);
      mb.count().should.eql({});
    });

    it("should emit a cancel event with the cancelled subscription as the first argument after it has reached its message limit", function()
    {
      var mb = new MessageBroker();
      var actualSubscription = {};

      mb.on('cancel', function(subscription)
      {
        actualSubscription = subscription;
      });

      var expectedSubscription = mb.subscribe('a').setLimit(1);

      mb.publish('a');

      actualSubscription.should.equal(expectedSubscription);
      mb.count().should.eql({});
    });

    it("should immediately publish from within a callback", function()
    {
      var mb = new MessageBroker();
      var actualCalls = [];
      var expectedCalls = ['before', 'inner', 'after'];

      mb.subscribe('inner', function()
      {
        actualCalls.push('inner');
      });
      mb.subscribe('a', function()
      {
        actualCalls.push('before');
        mb.publish('inner');
        actualCalls.push('after');
      });
      mb.publish('a');

      actualCalls.should.eql(expectedCalls);
      mb.count().should.eql({'inner': 1, 'a': 1});
    });

    it("should not invoke callback of the only subscription cancelled during sending of a message", function()
    {
      var mb = new MessageBroker();
      var calls = 0;

      var sub1 = mb.subscribe('a', function()
      {
        ++calls;

        sub1.cancel();
      });

      mb.publish('a');
      mb.publish('a');

      calls.should.equal(1);
      mb.count().should.eql({});
    });

    it("should invoke callback of the only remaining subscription not cancelled during sending of a message", function()
    {
      var mb = new MessageBroker();
      var actualSubs = [];

      var sub1 = mb.subscribe('a', function(message, topic, meta, sub)
      {
        actualSubs.push(sub);

        sub1.cancel();
      });
      var sub2 = mb.subscribe('a', function(message, topic, meta, sub)
      {
        actualSubs.push(sub);
      });

      var expectedSubs = [sub1, sub2, sub2];

      mb.publish('a');
      mb.publish('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'a': 1});
    });

    it("should not invoke callbacks of multiple subscriptions cancelled during sending of a message", function()
    {
      var mb = new MessageBroker();
      var actualSubs = [];

      var sub1 = mb.subscribe('a', function(message, topic, meta, sub)
      {
        actualSubs.push(sub);

        sub2.cancel();
        sub4.cancel();
      });

      function addSub(message, topic, meta, sub)
      {
        actualSubs.push(sub);
      }

      var sub2 = mb.subscribe('a', addSub);
      var sub3 = mb.subscribe('a', addSub);
      var sub4 = mb.subscribe('a', addSub);
      var sub5 = mb.subscribe('a', addSub);

      var expectedSubs = [sub1, sub3, sub5];

      mb.publish('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'a': 3});
    });

    it("should not invoke callbacks of multiple subscriptions cancelled during sending of a message in reverse order", function()
    {
      var mb = new MessageBroker();
      var actualSubs = [];

      var sub1 = mb.subscribe('a', function(message, topic, meta, sub)
      {
        actualSubs.push(sub);

        sub4.cancel();
        sub2.cancel();
      });

      function addSub(message, topic, meta, sub)
      {
        actualSubs.push(sub);
      }

      var sub2 = mb.subscribe('a', addSub);
      var sub3 = mb.subscribe('a', addSub);
      var sub4 = mb.subscribe('a', addSub);
      var sub5 = mb.subscribe('a', addSub);

      var expectedSubs = [sub1, sub3, sub5];

      mb.publish('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'a': 3});
    });

    it("should throw an Error if the specified topic is invalid", function()
    {
      var mb = new MessageBroker();

      mb.publish.bind(mb, '').should.throw();
      mb.publish.bind(mb, '.').should.throw();
      mb.publish.bind(mb, '..').should.throw();
      mb.count().should.eql({});
    });

    it("should throw an Error if the specified topic is not a string", function()
    {
      var mb = new MessageBroker();

      mb.publish.bind(mb, undefined).should.throw(/^Invalid subscription topic/);
      mb.publish.bind(mb, 123).should.throw(/^Invalid subscription topic/);
      mb.count().should.eql({});
    });

    it("should set the meta parameter to an empty object if it was not specified", function()
    {
      var mb = new MessageBroker();

      mb.on('message', function(message, topic, meta)
      {
        meta.should.eql({});
      });
      mb.subscribe('a', function(message, topic, meta)
      {
        meta.should.eql({});
      });
      mb.publish('a');
      mb.count().should.eql({'a': 1});
    });
  });

  describe("count", function()
  {
    function subscribeToTopics(mb, topicToCountMap)
    {
      Object.keys(topicToCountMap).forEach(function(topic)
      {
        var count = topicToCountMap[topic];

        for (var i = 0; i < count; ++i)
        {
          mb.subscribe(topic);
        }
      });
    }

    it("should return an empty object if there are no subscriptions", function()
    {
      var mb = new MessageBroker();

      mb.count().should.eql({});
    });

    it("should return an object with topic as a key and 1 as a value if there is only one subscription", function()
    {
      var mb = new MessageBroker();
      var expectedCount = {
        'a': 1
      };

      subscribeToTopics(mb, expectedCount);

      var actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should return an object with topic as a key and number of subscriptions to that topic as a value", function()
    {
      var mb = new MessageBroker();
      var expectedCount = {
        'a': 3
      };

      subscribeToTopics(mb, expectedCount);

      var actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should return an object with topics as keys and number of subscriptions to these topics as values", function()
    {
      var mb = new MessageBroker();
      var expectedCount = {
        'a': 1,
        'b': 2,
        'c': 1
      };

      subscribeToTopics(mb, expectedCount);

      var actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should support nested subscriptions", function()
    {
      var mb = new MessageBroker();
      var expectedCount = {
        'a.b': 1,
        'a.b.c': 2,
        'z.x.y': 1
      };

      subscribeToTopics(mb, expectedCount);

      var actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should support subscriptions with ANY topic part", function()
    {
      var mb = new MessageBroker();
      var expectedCount = {
        '*': 1,
        'a.*.c': 2,
        'z.*.*': 1
      };

      subscribeToTopics(mb, expectedCount);

      var actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should support subscriptions with ALL topic part", function()
    {
      var mb = new MessageBroker();
      var expectedCount = {
        '**': 1,
        'a.**': 2,
        'z.y.**': 1
      };

      subscribeToTopics(mb, expectedCount);

      var actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should support subscriptions with mixed topic parts", function()
    {
      var mb = new MessageBroker();
      var expectedCount = {
        '**': 1,
        'a': 2,
        'a.**': 2,
        'a.b.c': 3,
        'z.y.**': 1,
        'f.o.*.bar.**': 1
      };

      subscribeToTopics(mb, expectedCount);

      var actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });
  });

  describe("sandbox", function()
  {
    it("should return an instance of Sandbox bound to the creating MessageBroker", function()
    {
      var mb = new MessageBroker();
      var sb = mb.sandbox();
      var messageCalls = 0;

      sb.should.an.instanceOf(Sandbox);

      mb.on('message', function() { ++messageCalls; });
      sb.publish('hello', 'world!');

      messageCalls.should.equal(1);
    });
  });

  describe("destroy", function()
  {
    it("should cancel all subscriptions", function()
    {
      var mb = new MessageBroker();
      var expectedSubs = [];
      var actualSubs = [];

      mb.on('cancel', function(sub) { actualSubs.push(sub); });

      expectedSubs.push(
        mb.subscribe('a'),
        mb.subscribe('b'),
        mb.subscribe('c')
      );

      mb.destroy();

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({});
    });

    it("should emit empty topic for each distinct subscribed topic", function()
    {
      var mb = new MessageBroker();
      var expectedTopics = ['a', 'b', 'c'];
      var actualTopics = [];

      mb.on('empty topic', function(topic) { actualTopics.push(topic); });

      mb.subscribe('a');
      mb.subscribe('b');
      mb.subscribe('c');

      mb.destroy();

      expectedTopics.should.eql(actualTopics);
      mb.count().should.eql({});
    });
  });

  describe("on", function()
  {
    it("should add the specified callback to the specified event", function()
    {
      var mb = new MessageBroker();
      var expectedEmittedEvents = ['subscribe', 'cancel', 'new topic', 'empty topic', 'message'];
      var actualEmittedEvents = [];

      expectedEmittedEvents.forEach(function(eventName)
      {
        mb.on(eventName, function()
        {
          actualEmittedEvents.push(eventName);
        });

        mb.emit(eventName);
      });

      actualEmittedEvents.should.eql(expectedEmittedEvents);
    });

    it("should allow multiple callbacks to the same event", function()
    {
      var mb = new MessageBroker();
      var calls = 0;

      mb.on('message', function() { ++calls; });
      mb.on('message', function() { ++calls; });
      mb.on('message', function() { ++calls; });

      mb.emit('message');

      calls.should.equal(3);
    });

    it("should throw an Error if the specified event name is invalid", function()
    {
      var mb = new MessageBroker();

      mb.on.bind(mb, 'hopefully an unknown event', function() {}).should.throw();
    });

    it("should return self", function()
    {
      var mb = new MessageBroker();

      mb.on('message', function() {}).should.equal(mb);
    });
  });

  describe("off", function()
  {
    it("should do nothing if no callbacks were added for the specified event", function()
    {
      var mb = new MessageBroker();

      mb.off('message', function() {});
    });

    it("should do nothing if the specified callback does not match the one added for the specified event", function()
    {
      var mb = new MessageBroker();
      var calls = 0;

      mb.on('message', function() { ++calls; });
      mb.off('message', function() {});
      mb.emit('message');

      calls.should.equal(1);
    });

    it("should remove the matching event and callback", function()
    {
      var mb = new MessageBroker();
      var calls = 0;
      var cb = function() { ++calls; };

      mb.on('message', cb);
      mb.off('message', cb);
      mb.emit('message');

      calls.should.equal(0);
    });

    it("should not remove not matching event and callback", function()
    {
      var mb = new MessageBroker();
      var calls1 = 0;
      var calls2 = 0;
      var cb1 = function() { ++calls1; };
      var cb2 = function() { ++calls2; };

      mb.on('message', cb1);
      mb.on('message', cb2);
      mb.off('message', cb1);
      mb.emit('message');

      calls1.should.equal(0);
      calls2.should.equal(1);
    });

    it("should throw an Error if the specified event name is invalid", function()
    {
      var mb = new MessageBroker();

      mb.off.bind(mb, 'hopefully an unknown event', function() {}).should.throw();
    });

    it("should return self", function()
    {
      var mb = new MessageBroker();

      mb.off('message', function() {}).should.equal(mb);
    });
  });

  describe("emit", function()
  {
    it("should do nothing if there are no callbacks added for the specified event", function()
    {
      var mb = new MessageBroker();

      mb.emit('message');
    });

    it("should invoke callbacks added for the specified event", function()
    {
      var mb = new MessageBroker();
      var calls = 0;
      var cb = function() { ++calls; };

      mb.on('message', cb);
      mb.on('message', cb);
      mb.emit('message');

      calls.should.equal(2);
    });

    it("should pass the additional arguments to the callback", function()
    {
      var mb = new MessageBroker();
      var expectedArgs = [];
      var actualArgs = [];

      mb.on('message', function()
      {
        actualArgs = Array.prototype.slice.call(arguments);
      });

      function emitMessageEvent(args)
      {
        expectedArgs = args;

        mb.emit.apply(mb, [].concat('message', args));
      }

      emitMessageEvent([1]);
      actualArgs.should.eql(expectedArgs);

      emitMessageEvent([1, 2]);
      actualArgs.should.eql(expectedArgs);

      emitMessageEvent([1, 2, 3]);
      actualArgs.should.eql(expectedArgs);

      emitMessageEvent([1, 2, 3, 4]);
      actualArgs.should.eql(expectedArgs);

      emitMessageEvent([1, 2, 3, 4, 5]);
      actualArgs.should.eql(expectedArgs);
    });

    it("should pass the additional arguments to all callbacks", function()
    {
      var mb = new MessageBroker();
      var expectedArgs = [];
      var actualArgs = [];

      function pushActualArgs()
      {
        actualArgs.push(Array.prototype.slice.call(arguments));
      }

      mb.on('message', pushActualArgs);
      mb.on('message', pushActualArgs);

      function emitMessageEvent(args)
      {
        expectedArgs.push(args);
        expectedArgs.push(args);

        mb.emit.apply(mb, [].concat('message', args));
      }

      emitMessageEvent([1]);
      emitMessageEvent([1, 2]);
      emitMessageEvent([1, 2, 3]);
      emitMessageEvent([1, 2, 3, 4]);
      emitMessageEvent([1, 2, 3, 4, 5]);

      actualArgs.should.eql(expectedArgs);
    });

    it("should throw an Error if the specified event name is invalid", function()
    {
      var mb = new MessageBroker();

      mb.emit.bind(mb, 'hopefully an unknown event').should.throw();
    });

    it("should return self", function()
    {
      var mb = new MessageBroker();

      mb.emit('message').should.equal(mb);
    });
  });

  describe("cancellation", function()
  {
    it("should clean chosen subscriptions", function()
    {
      var mb = new MessageBroker();
      var calls = [];
      var s1, s2, s3, s4;

      s1 = mb.subscribe('a', function()
      {
        calls.push(1);
        s2.cancel();

        if (!s4)
        {
          s4 = mb.subscribe('a', function() { calls.push(4); });
        }
      });
      s2 = mb.subscribe('a', function() { calls.push(2); });
      s3 = mb.subscribe('a', function()
      {
        calls.push(3);
        s1.cancel();
        s3.cancel();
      });

      mb.publish('a');
      mb.publish('a');
      mb.publish('a');

      calls.should.be.eql([1, 3, 4, 4]);
      mb.count().should.be.eql({a: 1});
    });

    it("should clean all subscriptions", function()
    {
      var mb = new MessageBroker();
      var calls = [];
      var s1, s2, s3, s4;

      s1 = mb.subscribe('a', function()
      {
        calls.push(1);
        s2.cancel();

        if (!s4)
        {
          s4 = mb.subscribe('a', function() { calls.push(4); });
        }
      });
      s2 = mb.subscribe('a', function() { calls.push(2); });
      s3 = mb.subscribe('a', function()
      {
        calls.push(3);
        s4.cancel();
        s1.cancel();
        s3.cancel();
      });

      mb.publish('a');
      mb.publish('a');
      mb.publish('a');

      calls.should.be.eql([1, 3]);
      mb.count().should.be.eql({});
    });

    it("should clean the single cancelled subscription", function()
    {
      var mb = new MessageBroker();
      var calls = [];
      var s1, s2;

      s1 = mb.subscribe('a', function()
      {
        calls.push(1);
        s1.cancel();
      });
      s2 = mb.subscribe('a', function() { calls.push(2); });

      mb.publish('a');
      mb.publish('a');
      mb.publish('a');

      calls.should.be.eql([1, 2, 2, 2]);
      mb.count().should.be.eql({a: 1});
    });

    it("should allow a callback to unsubscribe from its own topic", function()
    {
      var mb = new MessageBroker();
      var calls = [];
      var emptyTopics = [];

      mb.on('empty topic', function(topic) { emptyTopics.push(topic); });

      mb.subscribe('a', function() { calls.push(1); mb.unsubscribe('a'); });
      mb.subscribe('a', function() { calls.push(2); });
      mb.subscribe('a.b', function() { calls.push(3); mb.unsubscribe('a.b'); });
      mb.subscribe('a.b', function() { calls.push(4); });
      mb.subscribe('a.b', function() { calls.push(5); });

      mb.publish('a');
      mb.publish('a.b');
      mb.publish('a');
      mb.publish('a.b');

      calls.should.be.eql([1, 3]);
      emptyTopics.should.be.eql(['a', 'a.b']);
      mb.count().should.be.eql({});
    });

    it("should allow a callback to remove all subscriptions", function()
    {
      var mb = new MessageBroker();
      var calls = [];

      mb.subscribe('a', function() { calls.push(1); mb.unsubscribe(); });
      mb.subscribe('a', function() { calls.push(2); });
      mb.subscribe('**', function() { calls.push(3); });

      mb.publish('a');

      calls.should.be.eql([3, 1]);
      mb.count().should.be.eql({});

      mb.subscribe('a', function() { calls.push(4); });
      mb.publish('a');

      calls.should.be.eql([3, 1, 4]);
      mb.count().should.be.eql({a: 1});
    });

    it("should allow a callback to destroy the broker", function()
    {
      var mb1 = new MessageBroker();
      var mb2 = new MessageBroker();
      var calls = [];

      mb1.subscribe('a', function() { calls.push(1); mb1.destroy(); });
      mb1.subscribe('a', function() { calls.push(2); });
      mb1.publish('a');

      mb2.subscribe('**', function() { calls.push(3); mb2.destroy(); });
      mb2.subscribe('a', function() { calls.push(4); });
      mb2.publish('a');

      calls.should.be.eql([1, 3]);
      mb1.count().should.be.eql({});
      mb2.count().should.be.eql({});
    });

    it("should keep a subscription that a callback adds after it unsubscribed from its own topic", function()
    {
      var mb = new MessageBroker();
      var calls = [];
      var s2;

      mb.subscribe('a', function()
      {
        calls.push(1);
        s2.cancel();
        mb.unsubscribe('a');
        mb.subscribe('a', function() { calls.push(4); });
      });
      s2 = mb.subscribe('a', function() { calls.push(2); });
      mb.subscribe('a', function() { calls.push(3); });

      mb.publish('a');
      mb.publish('a');

      calls.should.be.eql([1, 4]);
      mb.count().should.be.eql({a: 1});
    });

    it("should keep a subscription that a cancel listener adds during unsubscribe", function()
    {
      var mb = new MessageBroker();
      var calls = [];
      var added = false;

      mb.on('cancel', function()
      {
        if (!added)
        {
          added = true;
          mb.subscribe('a', function() { calls.push(3); });
        }
      });

      mb.subscribe('a', function() { calls.push(1); });
      mb.subscribe('a', function() { calls.push(2); });
      mb.unsubscribe('a');
      mb.publish('a');

      calls.should.be.eql([3]);
      mb.count().should.be.eql({a: 1});
    });

    it("should rethrow an Error from a callback and not send the message to the next subscriptions", function()
    {
      var mb = new MessageBroker();
      var calls = [];

      mb.subscribe('a', function() { calls.push(1); throw new Error('TEST'); });
      mb.subscribe('a', function() { calls.push(2); });

      mb.publish.bind(mb, 'a').should.throw('TEST');

      calls.should.be.eql([1]);
      mb.count().should.be.eql({a: 2});
    });

    it("should remove cancelled subscriptions after a callback threw an Error", function()
    {
      var mb = new MessageBroker();
      var emptyTopics = [];
      var s2;

      mb.on('empty topic', function(topic) { emptyTopics.push(topic); });

      var s1 = mb.subscribe('a', function() { s2.cancel(); throw new Error('TEST'); });
      s2 = mb.subscribe('a');
      var s3 = mb.subscribe('a');
      var s4 = mb.subscribe('a.b', function() { throw new Error('TEST'); });

      mb.publish.bind(mb, 'a').should.throw('TEST');
      mb.count().should.be.eql({'a': 2, 'a.b': 1});

      mb.publish.bind(mb, 'a.b').should.throw('TEST');

      s1.cancel();
      s3.cancel();
      s4.cancel();

      mb.count().should.be.eql({});
      emptyTopics.should.be.eql(['a', 'a.b']);
    });

    it("should emit an empty topic event if all subscriptions were cancelled during sending of a message", function()
    {
      var mb = new MessageBroker();
      var events = [];
      var s1, s2;

      mb.on('new topic', function(topic) { events.push('new ' + topic); });
      mb.on('empty topic', function(topic) { events.push('empty ' + topic); });

      s1 = mb.subscribe('a', function() { s1.cancel(); s2.cancel(); });
      s2 = mb.subscribe('a');
      mb.publish('a');
      mb.subscribe('a');

      events.should.be.eql(['new a', 'empty a', 'new a']);
      mb.count().should.be.eql({a: 1});
    });

    it("should not emit an empty topic event if only some subscriptions were cancelled during sending of a message", function()
    {
      var mb = new MessageBroker();
      var emptyTopics = [];
      var s1, s2;

      mb.on('empty topic', function(topic) { emptyTopics.push(topic); });

      s1 = mb.subscribe('a', function() { s1.cancel(); s2.cancel(); });
      s2 = mb.subscribe('a');
      mb.subscribe('a');
      mb.publish('a');

      emptyTopics.should.be.eql([]);
      mb.count().should.be.eql({a: 1});
    });
  });

  describe("topic parts that are Object.prototype property names", function()
  {
    var TOPICS = [
      'constructor',
      '__proto__',
      'toString',
      'valueOf',
      'hasOwnProperty',
      'a.hasOwnProperty.b',
      'a.b.valueOf',
      '__proto__.constructor.toString'
    ];

    function createCount(topics)
    {
      // JSON.parse() creates an own `__proto__` property.
      var pairs = topics.map(function(topic) { return JSON.stringify(topic) + ':1'; });

      return JSON.parse('{' + pairs.join(',') + '}');
    }

    it("should send messages to subscriptions of these topics", function()
    {
      var mb = new MessageBroker();

      TOPICS.forEach(function(topic)
      {
        var calls = [];

        mb.subscribe(topic, function(message, actualTopic) { calls.push([message, actualTopic]); });
        mb.publish(topic, 'hello');

        calls.should.eql([['hello', topic]], topic);
      });
    });

    it("should not send messages to subscriptions of other topics", function()
    {
      var mb = new MessageBroker();
      var calls = 0;

      mb.subscribe('a', function() { ++calls; });
      mb.subscribe('constructor', function() { ++calls; });
      mb.subscribe('__proto__.b', function() { ++calls; });

      mb.publish('toString');
      mb.publish('a.constructor');
      mb.publish('constructor.a');
      mb.publish('__proto__');
      mb.publish('a.__proto__.b');

      calls.should.equal(0);
    });

    it("should do nothing if messages are published to these topics without subscriptions", function()
    {
      var mb = new MessageBroker();

      TOPICS.forEach(function(topic) { mb.publish(topic); });

      mb.count().should.eql({});
    });

    it("should send messages to ANY and ALL subscriptions", function()
    {
      var mb = new MessageBroker();
      var calls = {};

      ['*', '**', 'a.*', 'a.**', '*.constructor'].forEach(function(topic)
      {
        calls[topic] = [];

        mb.subscribe(topic, function(message, actualTopic) { calls[topic].push(actualTopic); });
      });

      mb.publish('constructor');
      mb.publish('a.__proto__');
      mb.publish('a.b.toString');
      mb.publish('x.constructor');

      calls.should.eql({
        '*': ['constructor'],
        '**': ['constructor', 'a.__proto__', 'a.b.toString', 'x.constructor'],
        'a.*': ['a.__proto__'],
        'a.**': ['a.__proto__', 'a.b.toString'],
        '*.constructor': ['x.constructor']
      });
    });

    it("should remove subscriptions of these topics", function()
    {
      var mb = new MessageBroker();
      var cancelCalls = 0;

      mb.on('cancel', function() { ++cancelCalls; });

      TOPICS.forEach(function(topic) { mb.subscribe(topic); });
      TOPICS.forEach(function(topic) { mb.unsubscribe(topic); });

      cancelCalls.should.equal(TOPICS.length);
      mb.count().should.eql({});
    });

    it("should do nothing if there are no subscriptions to these topics", function()
    {
      var mb = new MessageBroker();

      mb.subscribe('a');

      TOPICS.forEach(function(topic) { mb.unsubscribe(topic); });

      mb.count().should.eql({'a': 1});
    });

    it("should count subscriptions of these topics", function()
    {
      var mb = new MessageBroker();

      TOPICS.forEach(function(topic) { mb.subscribe(topic); });

      var actualCount = mb.count();

      Object.keys(actualCount).sort().should.eql(TOPICS.slice().sort());
      actualCount.should.eql(createCount(TOPICS));
      Object.getPrototypeOf(actualCount).should.equal(Object.prototype);
    });

    it("should cancel subscriptions of these topics if the broker is destroyed", function()
    {
      var mb = new MessageBroker();
      var emptyTopics = [];

      mb.on('empty topic', function(topic) { emptyTopics.push(topic); });

      TOPICS.forEach(function(topic) { mb.subscribe(topic); });

      mb.destroy();

      emptyTopics.sort().should.eql(TOPICS.slice().sort());
      mb.count().should.eql({});
    });

    it("should support these topics in a sandbox", function()
    {
      var mb = new MessageBroker();
      var sb = mb.sandbox();
      var calls = 0;

      sb.subscribe('constructor', function() { ++calls; });
      sb.subscribe('__proto__', function() { ++calls; });
      sb.publish('constructor');
      sb.publish('__proto__');
      sb.unsubscribe('constructor');
      sb.publish('constructor');

      calls.should.equal(2);
      mb.count().should.eql(createCount(['__proto__']));

      sb.destroy();

      mb.count().should.eql({});
    });
  });
});
