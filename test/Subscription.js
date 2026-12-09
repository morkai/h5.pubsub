'use strict';

const should = require('should');
const Subscription = require('../lib/Subscription');

describe("Subscription", function()
{
  function newSub()
  {
    return new Subscription('1', 'a');
  }

  const originalCompileFilter = Subscription.compileFilter;

  function restoreCompileFilter()
  {
    Subscription.compileFilter = originalCompileFilter;
  }

  describe("compileFilter", function()
  {
    it("should throw an Error", function()
    {
      Subscription.compileFilter.bind(null, {}).should.throw();
    });
  });

  describe("getJSON", function()
  {
    it("should return a JSON object with id, topic, filter and limit properties", function()
    {
      const expected = {
        id: '1',
        topic: 'a',
        filter: null,
        limit: 3
      };

      const sub = new Subscription(expected.id, expected.topic);
      sub.setLimit(expected.limit);

      sub.toJSON().should.eql(expected);
    });

    it("should return a source of the filter function", function()
    {
      const filter = function(message)
      {
        return typeof message === 'string';
      };
      const expected = filter.toString();

      const sub = newSub();
      sub.setFilter(filter);

      const actual = sub.toJSON().filter;

      actual.should.equal(expected);
    });
  });

  describe("getId", function()
  {
    it("should return the subscription ID", function()
    {
      const id = 'expectedId';
      const sub = new Subscription(id, 'a');

      sub.getId().should.equal(id);
    });
  });

  describe("getTopic", function()
  {
    it("should return the subscription topic", function()
    {
      const topic = 'expected.topic';
      const sub = new Subscription('1', topic);

      sub.getTopic().should.equal(topic);
    });
  });

  describe("getFilter", function()
  {
    it("should return NULL if the filter was not set", function()
    {
      should.not.exist(newSub().getFilter());
    });

    it("should return the set filter", function()
    {
      const filter = function() { return true; };
      const sub = newSub().setFilter(filter);

      sub.getFilter().should.equal(filter);
    });
  });

  describe("setFilter", function()
  {
    afterEach(function()
    {
      restoreCompileFilter();
    });

    it("should set the filter to the specified function", function()
    {
      const filter = function() { return true; };
      const sub = newSub();

      sub.setFilter(filter);

      sub.getFilter().should.equal(filter);
    });

    it("should compile the specified filter if it is not a function", function()
    {
      let actualFilter = null;
      const expectedFilter = {foo: {$gt: 7}};

      Subscription.compileFilter = function(filter)
      {
        actualFilter = filter;

        return function() { return true; };
      };

      newSub().setFilter(expectedFilter);

      should.exist(actualFilter);
      actualFilter.should.equal(expectedFilter);
    });

    it("should throw an Error if the compileFilter() does not return a function", function()
    {
      Subscription.compileFilter = function() { return 'NOT_A_FUNCTION'; };

      const sub = newSub();

      sub.setFilter.bind(sub, {a: 1}).should.throw();
    });

    it("should return self", function()
    {
      const sub = newSub();

      sub.setFilter(function() {}).should.equal(sub);
    });
  });

  describe("getLimit", function()
  {
    it("should return 0 if the limit was not set", function()
    {
      newSub().getLimit().should.equal(0);
    });

    it("should return the set limit", function()
    {
      newSub().setLimit(3).getLimit().should.equal(3);
    });
  });

  describe("setLimit", function()
  {
    it("should set the subscription limit to the specified value", function()
    {
      const sub = newSub();

      sub.setLimit(10);

      sub.getLimit().should.equal(10);
    });

    it("should throw an Error if the specified limit is less than 1", function()
    {
      const sub = newSub();

      sub.setLimit.bind(sub, 0).should.throw();
      sub.setLimit.bind(sub, -10).should.throw();
    });

    it("should return self", function()
    {
      const sub = newSub();

      sub.setLimit(1).should.equal(sub);
    });
  });

  describe("getMessageCount", function()
  {
    it("should return 0 if no messages were sent", function()
    {
      newSub().getMessageCount().should.equal(0);
    });

    it("should return the number of sent messages", function()
    {
      const sub = newSub();

      sub.send('a', null, {});
      sub.send('b', null, {});
      sub.send('c', null, {});

      sub.getMessageCount().should.equal(3);
    });
  });

  describe("isCancelled", function()
  {
    it("should return false if the subscription was not cancelled", function()
    {
      newSub().isCancelled().should.be.false();
    });

    it("should return true if the subscription was cancelled", function()
    {
      const sub = newSub();

      sub.cancel();

      sub.isCancelled().should.be.true();
    });
  });

  describe("on", function()
  {
    it("should register the specified message listener function", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('message', function() { ++calls; });
      sub.send('a', null, {});

      calls.should.equal(1);
    });

    it("should register the specified cancel listener function", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('cancel', function() { ++calls; });
      sub.cancel();

      calls.should.equal(1);
    });

    it("should register the specified multiple listener functions", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('cancel', function() { ++calls; });
      sub.on('cancel', function() { ++calls; });
      sub.cancel();

      calls.should.equal(2);
    });

    it("should throw an Error if the specified event name is invalid", function()
    {
      const sub = newSub();

      function test()
      {
        sub.on('unknown event', function() {});
      }

      test.should.throw();
    });

    it("should do nothing if the subscription was cancelled", function()
    {
      const sub = newSub();

      sub.cancel();

      sub.on('unknown event', function() {});
    });
  });

  describe("off", function()
  {
    it("should remove the specified message listener function", function()
    {
      let calls = 0;
      const sub = newSub();

      function cb() { ++calls; }

      sub.on('message', cb);
      sub.off('message', cb);
      sub.send('a', null, {});

      calls.should.equal(0);
    });

    it("should remove only the specified listener function of 2", function()
    {
      let calls1 = 0;
      let calls2 = 0;
      const sub = newSub();

      function cb() { ++calls1; }

      sub.on('cancel', function() { ++calls2; });
      sub.on('cancel', cb);
      sub.off('cancel', cb);
      sub.cancel();

      calls1.should.equal(0);
      calls2.should.equal(1);
    });

    it("should remove only the specified listener function of 3", function()
    {
      let calls1 = 0;
      let calls2 = 0;
      let calls3 = 0;
      const sub = newSub();

      function cb() { ++calls1; }

      sub.on('cancel', function() { ++calls2; });
      sub.on('cancel', function() { ++calls3; });
      sub.on('cancel', cb);
      sub.off('cancel', cb);
      sub.cancel();

      calls1.should.equal(0);
      calls2.should.equal(1);
      calls3.should.equal(1);
    });

    it("should throw an Error if the specified event name is invalid", function()
    {
      const sub = newSub();

      function test()
      {
        sub.off('unknown event', function() {});
      }

      test.should.throw();
    });

    it("should do nothing if the subscription was cancelled", function()
    {
      const sub = newSub();

      sub.cancel();

      sub.off('unknown event', function() {});
    });

    it("should do nothing if the no listeners were registered", function()
    {
      const sub = newSub();

      sub.off('message', function() {});
    });

    it("should do nothing if the the specified listener was not registered", function()
    {
      const sub = newSub();

      sub.on('message', function() {});
      sub.on('message', function() {});
      sub.on('message', function() {});

      sub.off('message', function() {});
    });
  });

  describe("send", function()
  {
    it("should not emit a message event if the subscription was cancelled", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('message', function() { ++calls; });
      sub.cancel();
      sub.send('a', null, {});

      calls.should.equal(0);
    });

    it("should not emit a message event if the filter does not match the message", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.setFilter(function() { return false; });
      sub.on('message', function() { ++calls; });
      sub.send('a', null, {});

      calls.should.equal(0);
    });

    it("should pass message, topic, meta and self to the filter function", function()
    {
      const sub = newSub();
      const expectedArgs = ['message', 'topic', {me: 'ta'}, sub];
      let actualArgs = [];

      sub.setFilter(function() { actualArgs = Array.prototype.slice.call(arguments); });
      sub.send(expectedArgs[1], expectedArgs[0], expectedArgs[2]);

      actualArgs.should.eql(expectedArgs);
    });

    it("should emit a message event", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('message', function() { ++calls; });
      sub.send('a', null, {});

      calls.should.equal(1);
    });

    it("should invoke all message listeners", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('message', function() { ++calls; });
      sub.on('message', function() { ++calls; });
      sub.on('message', function() { ++calls; });
      sub.send('a', null, {});

      calls.should.equal(3);
    });

    it("should cancel the subscription if the message limit was reached", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('cancel', function() { ++calls; });
      sub.setLimit(1);
      sub.send('a', null, {});

      calls.should.equal(1);
    });
  });

  describe("cancel", function()
  {
    it("should emit a cancel event", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('cancel', function() { ++calls; });
      sub.cancel();

      calls.should.equal(1);
    });

    it("should invoke all cancel listeners", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('cancel', function() { ++calls; });
      sub.on('cancel', function() { ++calls; });
      sub.on('cancel', function() { ++calls; });
      sub.cancel();

      calls.should.equal(3);
    });

    it("should do nothing if the subscription was already cancelled", function()
    {
      let calls = 0;
      const sub = newSub();

      sub.on('cancel', function() { ++calls; });
      sub.cancel();
      sub.cancel();

      calls.should.equal(1);
    });

    it("should not make emit() throw", function()
    {
      const sub = newSub();

      sub.on('message', function() {});
      sub.cancel();

      sub.emit.bind(sub, 'message', 'a', 'b', {}, sub).should.not.throw();
      sub.emit.bind(sub, 'cancel', sub).should.not.throw();
    });
  });
});
