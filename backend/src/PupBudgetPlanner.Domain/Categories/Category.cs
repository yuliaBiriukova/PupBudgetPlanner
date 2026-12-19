namespace PupBudgetPlanner.Domain.Categories;

/// <summary>A row in the report (Food, Rent, …) that classifies expenses or incomes. Belongs to one group.</summary>
public sealed class Category
{
    public const int NameMaxLength = 50;

    public Guid Id { get; init; }

    public Guid GroupId { get; set; }

    public required string Name { get; set; }

    /// <summary>Position inside the group, from 1.</summary>
    public int SortOrder { get; set; }

    /// <summary>Hidden from the forms but kept for the transactions and reports that use it.</summary>
    public bool IsArchived { get; set; }

    /// <summary>
    /// The other members of the family see nothing of it (F-030): not the category, its transactions or its total.
    /// </summary>
    public bool IsPrivate { get; set; }

    /// <summary>
    /// The same for the copies of a Family category in every member's set (F-035): a change to one is made to all of
    /// them. Null for a category only its person has (Mine). A link no other member's copy carries counts as Mine too.
    /// </summary>
    public Guid? FamilyLink { get; set; }

    /// <summary>Hidden by "Hide for me": the family's other copies stay shown (F-035, Q-016 point 3).</summary>
    public bool IsHiddenForMeOnly { get; set; }

    /// <summary>Came with the family the person joined, until they close the note about it (F-035).</summary>
    public bool IsNewFromFamily { get; set; }

    /// <summary>An income category whose income is taxed (F-039, ADR 0046); Salary isn't by default.</summary>
    public bool IsTaxed { get; set; }
}
